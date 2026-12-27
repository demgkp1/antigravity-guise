import { execFile } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const MAX_REDIRECTS = 5;
const SYSTEM_PROXY_CACHE_TTL_MS = 15_000;
const SYSTEM_PROXY_CMD_TIMEOUT_MS = 1500;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const SENSITIVE_REDIRECT_HEADERS = new Set(['authorization', 'cookie', 'proxy-authorization']);

function createAbortError(reason) {
  if (reason instanceof Error) {
    return reason;
  }
  const msg = typeof reason === 'string' && reason.trim() ? reason.trim() : 'The operation was aborted';
  const err = new Error(msg);
  err.name = 'AbortError';
  err.code = 'ABORT_ERR';
  return err;
}

export function normalizeProxyUrl(raw, defaultProtocol = 'http:') {
  const value = String(raw || '').trim();
  if (!value) return null;

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value);
  const candidate = hasScheme ? value : `${defaultProtocol}//${value}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname) return null;
    if (parsed.protocol === 'socks:' || parsed.protocol === 'socks5h:') {
      parsed.protocol = 'socks5:';
    }
    if (
      parsed.protocol !== 'http:' &&
      parsed.protocol !== 'https:' &&
      parsed.protocol !== 'socks5:'
    ) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesBypassRule(targetUrl, rawRule) {
  const rule = String(rawRule || '').trim().toLowerCase();
  if (!rule) return false;
  if (rule === '*') return true;

  const hostname = targetUrl.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const port = targetUrl.port || (targetUrl.protocol === 'https:' ? '443' : '80');

  if (rule === '<local>') {
    return (
      (!hostname.includes('.') && !hostname.includes(':')) ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1'
    );
  }

  let ruleHost = rule;
  let rulePort = '';
  const bracketPortMatch = /^\[([^\]]+)\]:(\d+)$/.exec(rule);
  if (bracketPortMatch) {
    ruleHost = bracketPortMatch[1];
    rulePort = bracketPortMatch[2];
  } else if (!rule.includes('::')) {
    const colonIdx = rule.lastIndexOf(':');
    if (colonIdx > 0 && /^\d+$/.test(rule.slice(colonIdx + 1))) {
      ruleHost = rule.slice(0, colonIdx);
      rulePort = rule.slice(colonIdx + 1);
    }
  }
  ruleHost = ruleHost.replace(/^\[|\]$/g, '');

  if (rulePort && rulePort !== port) {
    return false;
  }

  if (ruleHost.includes('*')) {
    const regexStr = `^${ruleHost.split('*').map(escapeRegExp).join('.*')}$`;
    return new RegExp(regexStr, 'i').test(hostname);
  }

  const normalizedDomain = ruleHost.startsWith('.') ? ruleHost.slice(1) : ruleHost;
  if (!normalizedDomain) return false;
  return hostname === normalizedDomain || hostname.endsWith(`.${normalizedDomain}`);
}

export function shouldBypassProxy(targetUrl, bypassList, separator = ',') {
  if (!bypassList) return false;
  const items = Array.isArray(bypassList)
    ? bypassList
    : String(bypassList).split(separator);
  return items.some((entry) => matchesBypassRule(targetUrl, entry));
}

export function parseWindowsProxyServer(rawServer, targetProtocol) {
  const value = String(rawServer || '').trim();
  if (!value) return null;

  if (!value.includes('=')) {
    return normalizeProxyUrl(value, 'http:');
  }

  const map = new Map();
  for (const part of value.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const proto = trimmed.slice(0, eqIdx).trim().toLowerCase();
    const addr = trimmed.slice(eqIdx + 1).trim();
    if (addr) {
      map.set(proto, addr);
    }
  }

  const order = targetProtocol === 'https:'
    ? ['https', 'http', 'socks']
    : ['http', 'socks', 'https'];

  for (const key of order) {
    const addr = map.get(key);
    if (!addr) continue;
    const defaultScheme = key === 'socks' ? 'socks5:' : 'http:';
    const normalized = normalizeProxyUrl(addr, defaultScheme);
    if (normalized) return normalized;
  }
  return null;
}

export function parseWindowsRegQueryOutput(stdout) {
  const lines = String(stdout || '').split(/\r?\n/);
  let proxyEnable = false;
  let proxyServer = '';
  let proxyOverride = '';

  for (const line of lines) {
    const match = /^\s*(ProxyEnable|ProxyServer|ProxyOverride)\s+REG_\w+\s+(.*)$/i.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const val = match[2].trim();
    if (key === 'proxyenable') {
      const parsed = val.toLowerCase().startsWith('0x')
        ? Number.parseInt(val, 16)
        : Number.parseInt(val, 10);
      proxyEnable = parsed === 1;
    } else if (key === 'proxyserver') {
      proxyServer = val;
    } else if (key === 'proxyoverride') {
      proxyOverride = val;
    }
  }

  return { proxyEnable, proxyServer, proxyOverride };
}

export function parseScutilProxyOutput(stdout) {
  const lines = String(stdout || '').split(/\r?\n/);
  const scalars = new Map();
  const exceptions = [];
  let inExceptions = false;

  for (const line of lines) {
    if (/^\s*ExceptionsList\s*:\s*<array>\s*\{/i.test(line)) {
      inExceptions = true;
      continue;
    }
    if (inExceptions) {
      if (/^\s*\}/.test(line)) {
        inExceptions = false;
        continue;
      }
      const itemMatch = /^\s*\d+\s*:\s*(.+?)\s*$/.exec(line);
      if (itemMatch) {
        exceptions.push(itemMatch[1]);
      }
      continue;
    }
    const kvMatch = /^\s*([A-Za-z0-9_]+)\s*:\s*(.+?)\s*$/.exec(line);
    if (kvMatch) {
      scalars.set(kvMatch[1], kvMatch[2]);
    }
  }

  const pickHostPort = (enableKey, hostKey, portKey, scheme) => {
    if (scalars.get(enableKey) !== '1') return null;
    const host = scalars.get(hostKey);
    const port = scalars.get(portKey);
    if (!host) return null;
    const addr = port ? `${host}:${port}` : host;
    return normalizeProxyUrl(addr, scheme);
  };

  return {
    httpsProxy: pickHostPort('HTTPSEnable', 'HTTPSProxy', 'HTTPSPort', 'http:'),
    httpProxy: pickHostPort('HTTPEnable', 'HTTPProxy', 'HTTPPort', 'http:'),
    socksProxy: pickHostPort('SOCKSEnable', 'SOCKSProxy', 'SOCKSPort', 'socks5:'),
    exceptions,
  };
}

async function readWindowsSystemProxy() {
  try {
    const { stdout } = await execFileAsync(
      'reg.exe',
      ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],
      { windowsHide: true, timeout: SYSTEM_PROXY_CMD_TIMEOUT_MS },
    );
    const info = parseWindowsRegQueryOutput(stdout);
    if (!info.proxyEnable || !info.proxyServer) {
      return null;
    }
    return info;
  } catch {
    return null;
  }
}

async function readDarwinSystemProxy() {
  try {
    const { stdout } = await execFileAsync(
      'scutil',
      ['--proxy'],
      { timeout: SYSTEM_PROXY_CMD_TIMEOUT_MS },
    );
    return parseScutilProxyOutput(stdout);
  } catch {
    return null;
  }
}

export function createSystemProxyResolver({
  platform = process.platform,
  cacheTtlMs = SYSTEM_PROXY_CACHE_TTL_MS,
  readWindows = readWindowsSystemProxy,
  readDarwin = readDarwinSystemProxy,
} = {}) {
  let cachedAt = 0;
  let cachedValue = null;
  let inflight = null;

  return async function getSystemProxy(targetUrl) {
    const now = Date.now();
    if (cachedAt === 0 || (now - cachedAt) >= cacheTtlMs) {
      if (!inflight) {
        inflight = (async () => {
          try {
            if (platform === 'win32') {
              return await readWindows();
            }
            if (platform === 'darwin') {
              return await readDarwin();
            }
            return null;
          } finally {
            inflight = null;
          }
        })();
      }
      cachedValue = await inflight;
      cachedAt = Date.now();
    }

    if (!cachedValue) return null;

    if (platform === 'win32') {
      if (!cachedValue.proxyEnable || !cachedValue.proxyServer) return null;
      if (shouldBypassProxy(targetUrl, cachedValue.proxyOverride, ';')) {
        return null;
      }
      return parseWindowsProxyServer(cachedValue.proxyServer, targetUrl.protocol);
    }

    if (platform === 'darwin') {
      if (shouldBypassProxy(targetUrl, cachedValue.exceptions)) {
        return null;
      }
      if (targetUrl.protocol === 'https:') {
        return cachedValue.httpsProxy || cachedValue.httpProxy || cachedValue.socksProxy || null;
      }
      return cachedValue.httpProxy || cachedValue.socksProxy || cachedValue.httpsProxy || null;
    }

    return null;
  };
}

export async function resolveProxyForUrl(
  targetUrl,
  {
    env = process.env,
    getSystemProxy,
    noSystemProxy = false,
  } = {},
) {
  const urlObj = targetUrl instanceof URL ? targetUrl : new URL(String(targetUrl));
  const noProxy = env.NO_PROXY || env.no_proxy || '';
  if (shouldBypassProxy(urlObj, noProxy, ',')) {
    return { proxyUrl: null, source: 'no_proxy' };
  }

  const envCandidates = urlObj.protocol === 'https:'
    ? [env.HTTPS_PROXY, env.https_proxy, env.ALL_PROXY, env.all_proxy]
    : [env.HTTP_PROXY, env.http_proxy, env.ALL_PROXY, env.all_proxy];

  for (const candidate of envCandidates) {
    if (!candidate || !String(candidate).trim()) continue;
    const defaultScheme = candidate.trim().toLowerCase().startsWith('socks') ? 'socks5:' : 'http:';
    const normalized = normalizeProxyUrl(candidate, defaultScheme);
    if (normalized) {
      return { proxyUrl: normalized, source: 'env' };
    }
  }

  if (!noSystemProxy && typeof getSystemProxy === 'function') {
    const sysProxy = await getSystemProxy(urlObj);
    if (sysProxy) {
      return { proxyUrl: sysProxy, source: 'system' };
    }
  }

  return { proxyUrl: null, source: 'direct' };
}

function buildProxyAuthHeader(proxyUrlObj) {
  if (!proxyUrlObj.username && !proxyUrlObj.password) return '';
  const user = decodeURIComponent(proxyUrlObj.username || '');
  const pass = decodeURIComponent(proxyUrlObj.password || '');
  const encoded = Buffer.from(`${user}:${pass}`, 'utf8').toString('base64');
  return `Basic ${encoded}`;
}

function attachAbortSignal(signal, onAbort) {
  if (!signal) return () => {};
  if (signal.aborted) {
    onAbort(createAbortError(signal.reason));
    return () => {};
  }
  const handler = () => {
    onAbort(createAbortError(signal.reason));
  };
  signal.addEventListener('abort', handler, { once: true });
  return () => {
    signal.removeEventListener('abort', handler);
  };
}

function openHttpConnectTunnel(proxyUrlObj, targetHost, targetPort, signal) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let connectReq = null;
    let tunnelSocket = null;
    let detachAbort = () => {};

    const fail = (err) => {
      if (settled) return;
      settled = true;
      detachAbort();
      if (tunnelSocket && !tunnelSocket.destroyed) {
        tunnelSocket.destroy();
      }
      if (connectReq && !connectReq.destroyed) {
        connectReq.destroy();
      }
      reject(err);
    };

    detachAbort = attachAbortSignal(signal, fail);
    if (settled) return;

    const authority = targetHost.includes(':') ? `[${targetHost}]:${targetPort}` : `${targetHost}:${targetPort}`;
    const headers = { Host: authority };
    const authHeader = buildProxyAuthHeader(proxyUrlObj);
    if (authHeader) {
      headers['Proxy-Authorization'] = authHeader;
    }

    const proxyPort = Number(proxyUrlObj.port) || (proxyUrlObj.protocol === 'https:' ? 443 : 80);
    const transport = proxyUrlObj.protocol === 'https:' ? https : http;

    connectReq = transport.request({
      host: proxyUrlObj.hostname.replace(/^\[|\]$/g, ''),
      port: proxyPort,
      method: 'CONNECT',
      path: authority,
      headers,
      agent: false,
    });

    connectReq.on('connect', (proxyRes, socket, head) => {
      tunnelSocket = socket;
      if (settled) {
        socket.destroy();
        return;
      }
      if (proxyRes.statusCode !== 200) {
        proxyRes.resume();
        const err = new Error(`Proxy CONNECT ${proxyUrlObj.host} failed with HTTP ${proxyRes.statusCode}`);
        err.code = 'ERR_PROXY_CONNECT';
        err.statusCode = proxyRes.statusCode;
        fail(err);
        return;
      }
      if (head && head.length > 0) {
        socket.unshift(head);
      }
      settled = true;
      detachAbort();
      resolve(socket);
    });

    connectReq.on('response', (proxyRes) => {
      proxyRes.resume();
      const err = new Error(`Proxy CONNECT ${proxyUrlObj.host} returned unexpected HTTP ${proxyRes.statusCode}`);
      err.code = 'ERR_PROXY_CONNECT';
      err.statusCode = proxyRes.statusCode;
      fail(err);
    });

    connectReq.on('error', (err) => {
      fail(err);
    });

    connectReq.end();
  });
}

function openSocks5Tunnel(proxyUrlObj, targetHost, targetPort, signal) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let socket = null;
    let detachAbort = () => {};
    let buffer = Buffer.alloc(0);
    let stage = 'greeting';

    const fail = (err) => {
      if (settled) return;
      settled = true;
      detachAbort();
      if (socket) {
        socket.removeAllListeners('data');
        if (!socket.destroyed) socket.destroy();
      }
      reject(err);
    };

    detachAbort = attachAbortSignal(signal, fail);
    if (settled) return;

    const proxyHost = proxyUrlObj.hostname.replace(/^\[|\]$/g, '');
    const proxyPort = Number(proxyUrlObj.port) || 1080;
    const username = decodeURIComponent(proxyUrlObj.username || '');
    const password = decodeURIComponent(proxyUrlObj.password || '');
    const hasAuth = Boolean(username || password);

    socket = net.connect({ host: proxyHost, port: proxyPort });

    const sendConnect = () => {
      stage = 'connect';
      const hostBuf = Buffer.from(targetHost, 'utf8');
      if (hostBuf.length > 255) {
        fail(new Error(`Hostname too long for SOCKS5: ${targetHost}`));
        return;
      }
      const req = Buffer.alloc(7 + hostBuf.length);
      req[0] = 0x05;
      req[1] = 0x01; // CONNECT
      req[2] = 0x00;
      req[3] = 0x03; // DOMAINNAME
      req[4] = hostBuf.length;
      hostBuf.copy(req, 5);
      req.writeUInt16BE(targetPort, 5 + hostBuf.length);
      socket.write(req);
    };

    const tryConsume = () => {
      if (settled) return;
      if (stage === 'greeting') {
        if (buffer.length < 2) return;
        const ver = buffer[0];
        const method = buffer[1];
        buffer = buffer.subarray(2);
        if (ver !== 0x05 || method === 0xff) {
          fail(new Error(`SOCKS5 proxy ${proxyUrlObj.host} rejected greeting`));
          return;
        }
        if (method === 0x02) {
          stage = 'auth';
          const uBuf = Buffer.from(username, 'utf8');
          const pBuf = Buffer.from(password, 'utf8');
          const authReq = Buffer.alloc(3 + uBuf.length + pBuf.length);
          authReq[0] = 0x01;
          authReq[1] = uBuf.length;
          uBuf.copy(authReq, 2);
          authReq[2 + uBuf.length] = pBuf.length;
          pBuf.copy(authReq, 3 + uBuf.length);
          socket.write(authReq);
          return;
        }
        if (method === 0x00) {
          sendConnect();
          return;
        }
        fail(new Error(`SOCKS5 proxy ${proxyUrlObj.host} chose unsupported auth method ${method}`));
        return;
      }

      if (stage === 'auth') {
        if (buffer.length < 2) return;
        const status = buffer[1];
        buffer = buffer.subarray(2);
        if (status !== 0x00) {
          fail(new Error(`SOCKS5 proxy ${proxyUrlObj.host} authentication failed`));
          return;
        }
        sendConnect();
        return;
      }

      if (stage === 'connect') {
        if (buffer.length < 4) return;
        const atyp = buffer[3];
        let needed = 4;
        if (atyp === 0x01) {
          needed += 4 + 2;
        } else if (atyp === 0x04) {
          needed += 16 + 2;
        } else if (atyp === 0x03) {
          if (buffer.length < 5) return;
          needed += 1 + buffer[4] + 2;
        } else {
          fail(new Error(`SOCKS5 invalid address type ${atyp}`));
          return;
        }
        if (buffer.length < needed) return;
        const replyCode = buffer[1];
        const leftover = buffer.subarray(needed);
        buffer = Buffer.alloc(0);
        if (replyCode !== 0x00) {
          fail(new Error(`SOCKS5 CONNECT failed with code 0x${replyCode.toString(16)}`));
          return;
        }
        settled = true;
        detachAbort();
        socket.removeListener('data', onData);
        socket.removeListener('error', onError);
        socket.removeListener('close', onClose);
        if (leftover.length > 0) {
          socket.unshift(leftover);
        }
        resolve(socket);
      }
    };

    const onData = (chunk) => {
      buffer = buffer.length === 0 ? chunk : Buffer.concat([buffer, chunk]);
      tryConsume();
    };
    const onError = (err) => fail(err);
    const onClose = () => fail(new Error(`SOCKS5 proxy ${proxyUrlObj.host} closed connection unexpectedly`));

    socket.on('data', onData);
    socket.once('error', onError);
    socket.once('close', onClose);
    socket.once('connect', () => {
      if (settled) return;
      const methods = hasAuth ? [0x00, 0x02] : [0x00];
      socket.write(Buffer.from([0x05, methods.length, ...methods]));
    });
  });
}

function toHeadersObject(rawHeaders) {
  if (!rawHeaders) return {};
  if (rawHeaders instanceof Headers) {
    const out = {};
    for (const [k, v] of rawHeaders.entries()) {
      out[k] = v;
    }
    return out;
  }
  return { ...rawHeaders };
}

function createFetchResponse(nodeRes, finalUrl, signal) {
  const headers = new Headers();
  for (const [key, val] of Object.entries(nodeRes.headers)) {
    if (val === undefined) continue;
    if (Array.isArray(val)) {
      for (const item of val) {
        headers.append(key, String(item));
      }
    } else {
      headers.set(key, String(val));
    }
  }

  let preConsumeError = null;
  let consumed = false;
  const onPreConsumeError = (err) => {
    preConsumeError = err;
  };
  nodeRes.on('error', onPreConsumeError);

  let bodyPromise = null;
  const readBodyBuffer = () => {
    if (bodyPromise) return bodyPromise;
    consumed = true;
    nodeRes.removeListener('error', onPreConsumeError);
    bodyPromise = new Promise((resolve, reject) => {
      if (preConsumeError) {
        reject(preConsumeError);
        return;
      }
      if (nodeRes.readableEnded) {
        if (!nodeRes.complete) {
          reject(new Error('Response truncated prematurely'));
          return;
        }
        resolve(Buffer.alloc(0));
        return;
      }
      const chunks = [];
      let done = false;
      let detachAbort = () => {};

      const finishErr = (err) => {
        if (done) return;
        done = true;
        detachAbort();
        nodeRes.destroy();
        reject(err);
      };

      detachAbort = attachAbortSignal(signal, finishErr);
      if (done) return;

      nodeRes.on('data', (chunk) => chunks.push(chunk));
      nodeRes.once('end', () => {
        if (done) return;
        if (!nodeRes.complete) {
          finishErr(new Error('Response truncated prematurely'));
          return;
        }
        done = true;
        detachAbort();
        resolve(Buffer.concat(chunks));
      });
      nodeRes.once('error', finishErr);
      nodeRes.once('aborted', () => finishErr(new Error('Response aborted prematurely')));
    });
    return bodyPromise;
  };

  const status = Number(nodeRes.statusCode) || 0;
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: nodeRes.statusMessage || '',
    url: finalUrl,
    headers,
    body: {
      cancel() {
        if (!consumed) {
          nodeRes.removeListener('error', onPreConsumeError);
          nodeRes.destroy();
        }
      },
    },
    async arrayBuffer() {
      const buf = await readBodyBuffer();
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    },
    async text() {
      const buf = await readBodyBuffer();
      return buf.toString('utf8');
    },
    async json() {
      const buf = await readBodyBuffer();
      return JSON.parse(buf.toString('utf8'));
    },
  };
}

async function performHttpRequest(urlObj, options, proxyUrl) {
  const signal = options?.signal;
  if (signal?.aborted) {
    throw createAbortError(signal.reason);
  }

  const method = String(options?.method || 'GET').toUpperCase();
  const headers = toHeadersObject(options?.headers);
  const body = options?.body;
  const targetHost = urlObj.hostname.replace(/^\[|\]$/g, '');
  const targetPort = Number(urlObj.port) || (urlObj.protocol === 'https:' ? 443 : 80);

  let tunnelSocket = null;
  let transportModule = urlObj.protocol === 'https:' ? https : http;
  const reqOptions = {
    method,
    headers,
  };

  if (proxyUrl) {
    const proxyObj = new URL(proxyUrl);
    if (proxyObj.protocol === 'socks5:') {
      tunnelSocket = await openSocks5Tunnel(proxyObj, targetHost, targetPort, signal);
      if (urlObj.protocol === 'https:') {
        const tlsSocket = tls.connect({
          socket: tunnelSocket,
          servername: net.isIP(targetHost) ? undefined : targetHost,
          ALPNProtocols: ['http/1.1'],
        });
        reqOptions.hostname = targetHost;
        reqOptions.port = targetPort;
        reqOptions.path = `${urlObj.pathname}${urlObj.search}`;
        reqOptions.agent = false;
        reqOptions.createConnection = () => tlsSocket;
      } else {
        reqOptions.hostname = targetHost;
        reqOptions.port = targetPort;
        reqOptions.path = `${urlObj.pathname}${urlObj.search}`;
        reqOptions.agent = false;
        reqOptions.createConnection = () => tunnelSocket;
      }
    } else if (urlObj.protocol === 'https:') {
      tunnelSocket = await openHttpConnectTunnel(proxyObj, targetHost, targetPort, signal);
      const tlsSocket = tls.connect({
        socket: tunnelSocket,
        servername: net.isIP(targetHost) ? undefined : targetHost,
        ALPNProtocols: ['http/1.1'],
      });
      reqOptions.hostname = targetHost;
      reqOptions.port = targetPort;
      reqOptions.path = `${urlObj.pathname}${urlObj.search}`;
      reqOptions.agent = false;
      reqOptions.createConnection = () => tlsSocket;
    } else {
      // HTTP target over HTTP/HTTPS proxy: send absolute-form request to proxy
      const proxyPort = Number(proxyObj.port) || (proxyObj.protocol === 'https:' ? 443 : 80);
      const proxyAuth = buildProxyAuthHeader(proxyObj);
      transportModule = proxyObj.protocol === 'https:' ? https : http;
      reqOptions.hostname = proxyObj.hostname.replace(/^\[|\]$/g, '');
      reqOptions.port = proxyPort;
      reqOptions.path = urlObj.href;
      reqOptions.agent = false;
      reqOptions.headers = {
        ...headers,
        Host: urlObj.host,
        ...(proxyAuth ? { 'Proxy-Authorization': proxyAuth } : {}),
      };
    }
  } else {
    reqOptions.hostname = targetHost;
    reqOptions.port = targetPort;
    reqOptions.path = `${urlObj.pathname}${urlObj.search}`;
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let detachAbort = () => {};
    let req = null;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      detachAbort();
      if (tunnelSocket && !tunnelSocket.destroyed) {
        tunnelSocket.destroy();
      }
      if (req && !req.destroyed) {
        req.destroy();
      }
      reject(err);
    };

    detachAbort = attachAbortSignal(signal, fail);
    if (settled) return;

    req = transportModule.request(reqOptions, (nodeRes) => {
      if (settled) {
        nodeRes.resume();
        return;
      }
      settled = true;
      detachAbort();
      resolve(nodeRes);
    });

    req.on('error', fail);

    if (body !== undefined && body !== null) {
      if (typeof body === 'string' || Buffer.isBuffer(body) || body instanceof Uint8Array) {
        req.write(body);
      } else {
        req.write(String(body));
      }
    }
    req.end();
  });
}

function isProxyRefusedError(err) {
  const code = err?.code || err?.cause?.code;
  return code === 'ECONNREFUSED' || code === 'ECONNRESET';
}

export function createProxyFetch({
  env = process.env,
  platform = process.platform,
  getSystemProxy = createSystemProxyResolver({ platform }),
} = {}) {
  return async function proxyFetch(input, options = {}) {
    let currentUrl = input instanceof URL ? new URL(input.href) : new URL(String(input));
    let currentMethod = String(options?.method || 'GET').toUpperCase();
    let currentHeaders = toHeadersObject(options?.headers);
    let currentBody = options?.body;
    const redirectMode = options?.redirect === 'manual' ? 'manual' : 'follow';
    const signal = options?.signal;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (signal?.aborted) {
        throw createAbortError(signal.reason);
      }

      const proxyInfo = await resolveProxyForUrl(currentUrl, { env, getSystemProxy });
      let nodeRes;
      try {
        nodeRes = await performHttpRequest(
          currentUrl,
          { ...options, method: currentMethod, headers: currentHeaders, body: currentBody, signal },
          proxyInfo.proxyUrl,
        );
      } catch (err) {
        if (proxyInfo.source === 'system' && proxyInfo.proxyUrl && isProxyRefusedError(err) && !signal?.aborted) {
          try {
            nodeRes = await performHttpRequest(
              currentUrl,
              { ...options, method: currentMethod, headers: currentHeaders, body: currentBody, signal },
              null,
            );
          } catch (directErr) {
            const combined = new Error(
              `System proxy ${new URL(proxyInfo.proxyUrl).host} unavailable (${err.code || err.message}); direct request failed (${directErr.code || directErr.message})`,
              { cause: directErr },
            );
            combined.code = directErr.code || err.code;
            throw combined;
          }
        } else {
          throw err;
        }
      }

      const status = Number(nodeRes.statusCode) || 0;
      const location = nodeRes.headers?.location;
      if (REDIRECT_STATUSES.has(status) && location && redirectMode === 'follow') {
        nodeRes.resume();
        if (hop === MAX_REDIRECTS) {
          throw new Error(`Too many redirects while fetching ${currentUrl.href}`);
        }
        const nextUrl = new URL(String(location), currentUrl);
        if (nextUrl.protocol !== 'http:' && nextUrl.protocol !== 'https:') {
          throw new Error(`Unsupported redirect protocol: ${nextUrl.protocol}`);
        }
        if (nextUrl.origin !== currentUrl.origin) {
          const cleaned = {};
          for (const [k, v] of Object.entries(currentHeaders)) {
            if (!SENSITIVE_REDIRECT_HEADERS.has(k.toLowerCase())) {
              cleaned[k] = v;
            }
          }
          currentHeaders = cleaned;
        }
        if (status === 301 || status === 302 || status === 303) {
          currentMethod = 'GET';
          currentBody = undefined;
        }
        currentUrl = nextUrl;
        continue;
      }

      return createFetchResponse(nodeRes, currentUrl.href, signal);
    }

    throw new Error(`Too many redirects while fetching ${currentUrl.href}`);
  };
}

export const defaultFetch = createProxyFetch();
