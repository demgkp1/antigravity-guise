import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { describe, it } from 'node:test';
import {
  createProxyFetch,
  createSystemProxyResolver,
  normalizeProxyUrl,
  parseScutilProxyOutput,
  parseWindowsProxyServer,
  parseWindowsRegQueryOutput,
  resolveProxyForUrl,
  shouldBypassProxy,
} from '../src/installer/http-client.mjs';

async function startHttpServer(handler) {
  const sockets = new Set();
  const server = http.createServer(handler);
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address();
  return {
    server,
    port: addr.port,
    origin: `http://127.0.0.1:${addr.port}`,
    async close() {
      for (const socket of sockets) {
        socket.destroy();
      }
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

async function getUnusedPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  await new Promise((resolve) => server.close(() => resolve()));
  return port;
}

describe('installer/http-client', () => {
  it('normalizes proxy URLs and rejects unsupported schemes', () => {
    assert.equal(normalizeProxyUrl(''), null);
    assert.equal(normalizeProxyUrl('127.0.0.1:7890'), 'http://127.0.0.1:7890/');
    assert.equal(normalizeProxyUrl('https://proxy.local:8443'), 'https://proxy.local:8443/');
    assert.equal(normalizeProxyUrl('socks5h://127.0.0.1:1080'), 'socks5://127.0.0.1:1080');
    assert.equal(normalizeProxyUrl('socks://127.0.0.1:1080'), 'socks5://127.0.0.1:1080');
    assert.equal(normalizeProxyUrl('ftp://127.0.0.1:21'), null);
    assert.equal(normalizeProxyUrl('not a url ://'), null);
  });

  it('parses Windows reg.exe Internet Settings output', () => {
    const stdout = [
      '',
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings',
      '    ProxyEnable    REG_DWORD    0x1',
      '    ProxyServer    REG_SZ    http=127.0.0.1:7890;https=127.0.0.1:7891',
      '    ProxyOverride    REG_SZ    localhost;127.*;*.internal.local;<local>',
      '',
    ].join('\r\n');

    assert.deepEqual(parseWindowsRegQueryOutput(stdout), {
      proxyEnable: true,
      proxyServer: 'http=127.0.0.1:7890;https=127.0.0.1:7891',
      proxyOverride: 'localhost;127.*;*.internal.local;<local>',
    });

    const disabled = parseWindowsRegQueryOutput('    ProxyEnable    REG_DWORD    0x0\n    ProxyServer    REG_SZ    127.0.0.1:7890\n');
    assert.equal(disabled.proxyEnable, false);
    assert.equal(disabled.proxyServer, '127.0.0.1:7890');
    assert.equal(disabled.proxyOverride, '');
  });

  it('parses Windows ProxyServer strings for single and protocol-mapped formats', () => {
    assert.equal(parseWindowsProxyServer('', 'https:'), null);
    assert.equal(parseWindowsProxyServer('127.0.0.1:7890', 'https:'), 'http://127.0.0.1:7890/');

    const mapped = 'http=127.0.0.1:8080;https=127.0.0.1:8443;socks=127.0.0.1:1080';
    assert.equal(parseWindowsProxyServer(mapped, 'https:'), 'http://127.0.0.1:8443/');
    assert.equal(parseWindowsProxyServer(mapped, 'http:'), 'http://127.0.0.1:8080/');

    const socksOnly = 'socks=127.0.0.1:1080';
    assert.equal(parseWindowsProxyServer(socksOnly, 'https:'), 'socks5://127.0.0.1:1080');
    assert.equal(parseWindowsProxyServer(socksOnly, 'http:'), 'socks5://127.0.0.1:1080');
  });

  it('parses macOS scutil --proxy output', () => {
    const stdout = [
      '<dictionary> {',
      '  ExceptionsList : <array> {',
      '    0 : *.local',
      '    1 : 169.254/16',
      '    2 : localhost',
      '  }',
      '  FTPPassive : 1',
      '  HTTPEnable : 1',
      '  HTTPPort : 7890',
      '  HTTPProxy : 127.0.0.1',
      '  HTTPSEnable : 1',
      '  HTTPSPort : 7891',
      '  HTTPSProxy : 127.0.0.1',
      '  SOCKSEnable : 0',
      '  SOCKSPort : 1080',
      '  SOCKSProxy : 127.0.0.1',
      '}',
    ].join('\n');

    assert.deepEqual(parseScutilProxyOutput(stdout), {
      httpsProxy: 'http://127.0.0.1:7891/',
      httpProxy: 'http://127.0.0.1:7890/',
      socksProxy: null,
      exceptions: ['*.local', '169.254/16', 'localhost'],
    });
  });

  it('evaluates bypass rules for wildcards, domains, ports, and <local>', () => {
    assert.equal(shouldBypassProxy(new URL('https://api.github.com'), ''), false);
    assert.equal(shouldBypassProxy(new URL('https://api.github.com'), '*'), true);
    assert.equal(shouldBypassProxy(new URL('https://api.github.com'), '.github.com'), true);
    assert.equal(shouldBypassProxy(new URL('https://github.com'), '.github.com'), true);
    assert.equal(shouldBypassProxy(new URL('https://notgithub.com'), 'github.com'), false);
    assert.equal(shouldBypassProxy(new URL('https://svc.internal.local'), '*.internal.local'), true);
    assert.equal(shouldBypassProxy(new URL('https://api.example.com:8443'), 'api.example.com:8443'), true);
    assert.equal(shouldBypassProxy(new URL('https://api.example.com:443'), 'api.example.com:8443'), false);
    assert.equal(shouldBypassProxy(new URL('http://intranet/path'), '<local>', ';'), true);
    assert.equal(shouldBypassProxy(new URL('http://localhost:3000/'), '<local>', ';'), true);
    assert.equal(shouldBypassProxy(new URL('https://example.com/'), '<local>', ';'), false);
  });

  it('caches system proxy lookups and respects bypass overrides', async () => {
    let winReads = 0;
    const getWinProxy = createSystemProxyResolver({
      platform: 'win32',
      cacheTtlMs: 60_000,
      readWindows: async () => {
        winReads += 1;
        return {
          proxyEnable: true,
          proxyServer: '127.0.0.1:7890',
          proxyOverride: 'localhost;*.corp.local',
        };
      },
    });

    assert.equal(await getWinProxy(new URL('https://api.github.com/')), 'http://127.0.0.1:7890/');
    assert.equal(await getWinProxy(new URL('http://svc.corp.local/')), null);
    assert.equal(winReads, 1);

    let darwinReads = 0;
    const getDarwinProxy = createSystemProxyResolver({
      platform: 'darwin',
      cacheTtlMs: 60_000,
      readDarwin: async () => {
        darwinReads += 1;
        return {
          httpsProxy: 'http://127.0.0.1:8443/',
          httpProxy: 'http://127.0.0.1:8080/',
          socksProxy: null,
          exceptions: ['localhost'],
        };
      },
    });

    assert.equal(await getDarwinProxy(new URL('https://example.com/')), 'http://127.0.0.1:8443/');
    assert.equal(await getDarwinProxy(new URL('http://example.com/')), 'http://127.0.0.1:8080/');
    assert.equal(await getDarwinProxy(new URL('http://localhost:8080/')), null);
    assert.equal(darwinReads, 1);
  });

  it('resolves proxy precedence: NO_PROXY > env > system > direct', async () => {
    let sysCalls = 0;
    const getSystemProxy = async () => {
      sysCalls += 1;
      return 'http://127.0.0.1:9999/';
    };

    const bypassed = await resolveProxyForUrl('https://api.github.com/repos', {
      env: {
        HTTPS_PROXY: 'http://127.0.0.1:7890',
        NO_PROXY: 'github.com',
      },
      getSystemProxy,
    });
    assert.deepEqual(bypassed, { proxyUrl: null, source: 'no_proxy' });
    assert.equal(sysCalls, 0);

    const fromEnv = await resolveProxyForUrl('https://api.github.com/repos', {
      env: {
        HTTPS_PROXY: '127.0.0.1:7890',
      },
      getSystemProxy,
    });
    assert.deepEqual(fromEnv, { proxyUrl: 'http://127.0.0.1:7890/', source: 'env' });
    assert.equal(sysCalls, 0);

    const fromSystem = await resolveProxyForUrl('https://api.github.com/repos', {
      env: {},
      getSystemProxy,
    });
    assert.deepEqual(fromSystem, { proxyUrl: 'http://127.0.0.1:9999/', source: 'system' });
    assert.equal(sysCalls, 1);

    const direct = await resolveProxyForUrl('https://api.github.com/repos', {
      env: {},
      getSystemProxy,
      noSystemProxy: true,
    });
    assert.deepEqual(direct, { proxyUrl: null, source: 'direct' });
    assert.equal(sysCalls, 1);
  });

  it('forwards HTTP requests through a local HTTP proxy and includes Proxy-Authorization', async () => {
    const targetReceived = [];
    const target = await startHttpServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      targetReceived.push({
        method: req.method,
        url: req.url,
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ proxied: true }));
    });

    const proxyReceived = [];
    const proxy = await startHttpServer(async (req, res) => {
      proxyReceived.push({
        method: req.method,
        url: req.url,
        proxyAuth: req.headers['proxy-authorization'],
      });
      const parsed = new URL(req.url);
      const upstream = http.request(
        {
          hostname: parsed.hostname,
          port: parsed.port,
          path: `${parsed.pathname}${parsed.search}`,
          method: req.method,
          headers: req.headers,
        },
        (upstreamRes) => {
          res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
          upstreamRes.pipe(res);
        },
      );
      req.pipe(upstream);
    });

    try {
      const proxyFetch = createProxyFetch({
        env: {
          HTTP_PROXY: `http://alice:secret@${new URL(proxy.origin).host}`,
        },
        getSystemProxy: async () => null,
      });

      const res = await proxyFetch(`${target.origin}/v1/data?x=1`, {
        method: 'POST',
        headers: { 'X-Custom': 'yes' },
        body: 'hello-proxy',
      });

      assert.equal(res.ok, true);
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { proxied: true });

      assert.equal(proxyReceived.length, 1);
      assert.equal(proxyReceived[0].url, `${target.origin}/v1/data?x=1`);
      assert.equal(
        proxyReceived[0].proxyAuth,
        `Basic ${Buffer.from('alice:secret', 'utf8').toString('base64')}`,
      );

      assert.equal(targetReceived.length, 1);
      assert.equal(targetReceived[0].method, 'POST');
      assert.equal(targetReceived[0].url, '/v1/data?x=1');
      assert.equal(targetReceived[0].headers['x-custom'], 'yes');
      assert.equal(targetReceived[0].body, 'hello-proxy');
    } finally {
      await proxy.close();
      await target.close();
    }
  });

  it('follows 302 redirects, strips Authorization cross-origin, and supports redirect: manual', async () => {
    const destSeen = [];
    const dest = await startHttpServer((req, res) => {
      destSeen.push({
        method: req.method,
        url: req.url,
        authorization: req.headers.authorization || null,
        cookie: req.headers.cookie || null,
        xKeep: req.headers['x-keep'] || null,
      });
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('final-ok');
    });

    const originSeen = [];
    const origin = await startHttpServer((req, res) => {
      originSeen.push({
        method: req.method,
        url: req.url,
        authorization: req.headers.authorization || null,
      });
      if (req.url === '/start') {
        res.writeHead(302, { Location: '/same-origin' });
        res.end();
        return;
      }
      if (req.url === '/same-origin') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('same-ok');
        return;
      }
      if (req.url === '/cross') {
        res.writeHead(302, { Location: `${dest.origin}/landed` });
        res.end();
        return;
      }
      res.writeHead(404);
      res.end();
    });

    try {
      const proxyFetch = createProxyFetch({
        env: {},
        getSystemProxy: async () => null,
      });

      // Same-origin 302 preserves Authorization
      const sameRes = await proxyFetch(`${origin.origin}/start`, {
        headers: { Authorization: 'Bearer token-123' },
      });
      assert.equal(sameRes.status, 200);
      assert.equal(sameRes.url, `${origin.origin}/same-origin`);
      assert.equal(await sameRes.text(), 'same-ok');
      assert.equal(originSeen[1].authorization, 'Bearer token-123');

      // Cross-origin 302 strips Authorization & Cookie and converts POST -> GET
      const crossRes = await proxyFetch(`${origin.origin}/cross`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer secret',
          Cookie: 'sid=abc',
          'X-Keep': 'still-here',
        },
        body: 'payload',
      });
      assert.equal(crossRes.status, 200);
      assert.equal(crossRes.url, `${dest.origin}/landed`);
      assert.equal(await crossRes.text(), 'final-ok');
      assert.equal(destSeen.length, 1);
      assert.equal(destSeen[0].method, 'GET');
      assert.equal(destSeen[0].authorization, null);
      assert.equal(destSeen[0].cookie, null);
      assert.equal(destSeen[0].xKeep, 'still-here');

      // redirect: 'manual' returns 302 without following Location
      const manualRes = await proxyFetch(`${origin.origin}/cross`, {
        redirect: 'manual',
      });
      assert.equal(manualRes.status, 302);
      assert.equal(manualRes.headers.get('location'), `${dest.origin}/landed`);
      manualRes.body.cancel();
    } finally {
      await origin.close();
      await dest.close();
    }
  });

  it('aborts pre-aborted and in-flight requests via AbortSignal', async () => {
    const server = await startHttpServer((_req, res) => {
      // Leave response pending until client aborts and destroys socket
      res.writeHead(200);
    });

    try {
      const proxyFetch = createProxyFetch({
        env: {},
        getSystemProxy: async () => null,
      });

      const preAborted = new AbortController();
      preAborted.abort(new Error('already cancelled'));
      await assert.rejects(
        () => proxyFetch(`${server.origin}/slow`, { signal: preAborted.signal }),
        /already cancelled/,
      );

      const inflight = new AbortController();
      const timer = setTimeout(() => inflight.abort(new Error('aborted inflight')), 20);
      try {
        await assert.rejects(
          () => proxyFetch(`${server.origin}/slow`, { signal: inflight.signal }),
          /aborted inflight/,
        );
      } finally {
        clearTimeout(timer);
      }
    } finally {
      await server.close();
    }
  });

  it('falls back to direct connection when system proxy refuses connection, but not for env proxy', async () => {
    const closedPort = await getUnusedPort();
    const target = await startHttpServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('direct-ok');
    });

    try {
      const systemProxyFetch = createProxyFetch({
        env: {},
        getSystemProxy: async () => `http://127.0.0.1:${closedPort}/`,
      });
      const res = await systemProxyFetch(`${target.origin}/ping`);
      assert.equal(res.status, 200);
      assert.equal(await res.text(), 'direct-ok');

      const envProxyFetch = createProxyFetch({
        env: { HTTP_PROXY: `http://127.0.0.1:${closedPort}` },
        getSystemProxy: async () => null,
      });
      await assert.rejects(
        () => envProxyFetch(`${target.origin}/ping`),
        (err) => err?.code === 'ECONNREFUSED',
      );
    } finally {
      await target.close();
    }
  });

  it('tunnels requests through a local mock SOCKS5 proxy server', async () => {
    const target = await startHttpServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(`socks5:${req.url}`);
    });

    const socksSockets = new Set();
    const socksServer = net.createServer((client) => {
      socksSockets.add(client);
      client.on('close', () => socksSockets.delete(client));

      let stage = 'greeting';
      let buf = Buffer.alloc(0);
      let upstream = null;

      const cleanup = () => {
        if (upstream && !upstream.destroyed) upstream.destroy();
        if (!client.destroyed) client.destroy();
      };
      client.on('error', cleanup);

      client.on('data', (chunk) => {
        if (stage === 'tunnel') return;
        buf = Buffer.concat([buf, chunk]);

        if (stage === 'greeting') {
          if (buf.length < 2) return;
          const nMethods = buf[1];
          if (buf.length < 2 + nMethods) return;
          buf = buf.subarray(2 + nMethods);
          stage = 'connect';
          client.write(Buffer.from([0x05, 0x00]));
        }

        if (stage === 'connect') {
          if (buf.length < 5) return;
          const atyp = buf[3];
          let host = '';
          let portOffset = 0;
          if (atyp === 0x03) {
            const len = buf[4];
            if (buf.length < 5 + len + 2) return;
            host = buf.subarray(5, 5 + len).toString('utf8');
            portOffset = 5 + len;
          } else {
            cleanup();
            return;
          }
          const port = buf.readUInt16BE(portOffset);
          const leftover = buf.subarray(portOffset + 2);
          buf = Buffer.alloc(0);
          stage = 'tunnel';

          upstream = net.connect({ host, port }, () => {
            socksSockets.add(upstream);
            upstream.on('close', () => socksSockets.delete(upstream));
            client.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
            if (leftover.length > 0) upstream.write(leftover);
            client.pipe(upstream);
            upstream.pipe(client);
          });
          upstream.on('error', cleanup);
        }
      });
    });

    await new Promise((resolve, reject) => {
      socksServer.once('error', reject);
      socksServer.listen(0, '127.0.0.1', resolve);
    });
    const socksPort = socksServer.address().port;

    try {
      const proxyFetch = createProxyFetch({
        env: { HTTP_PROXY: `socks5://127.0.0.1:${socksPort}` },
        getSystemProxy: async () => null,
      });
      const res = await proxyFetch(`${target.origin}/tunnel-test`);
      assert.equal(res.status, 200);
      assert.equal(await res.text(), 'socks5:/tunnel-test');
    } finally {
      for (const s of socksSockets) {
        s.destroy();
      }
      await new Promise((resolve) => socksServer.close(() => resolve()));
      await target.close();
    }
  });
});
