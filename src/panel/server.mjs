import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_CONFIG,
  readConfig,
  resetConfig,
  sanitizeConfig,
  writeConfig,
} from '../config/store.mjs';

const LOOPBACK = '127.0.0.1';
const LOCAL_AUTHORITY = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::(\d{1,5}))?$/i;
const MAX_BODY = 32 * 1024;
const ALLOWED_MASCOT_ACTIONS = new Set([
  'feedDonut',
  'feedCoffee',
  'stack',
  'cheer',
  'theater',
]);

const PACKAGE_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const UI_DIR = resolve(PACKAGE_ROOT, 'sidecars', 'daemon', 'ui');
const LOGO_FILE = resolve(PACKAGE_ROOT, 'assets', 'logo.svg');
const PKG_FILE = resolve(PACKAGE_ROOT, 'package.json');

const STATIC_ASSETS = new Map([
  ['/', [resolve(UI_DIR, 'index.html'), 'text/html']],
  ['/app.js', [resolve(UI_DIR, 'app.js'), 'application/javascript']],
  ['/style.css', [resolve(UI_DIR, 'style.css'), 'text/css']],
  ['/logo.svg', [LOGO_FILE, 'image/svg+xml']],
]);

const API_METHODS = new Map([
  ['/api/state', 'GET'],
  ['/api/config', 'POST'],
  ['/api/reset', 'POST'],
  ['/api/import', 'POST'],
  ['/api/mascot-action', 'POST'],
]);

// Zero-dependency preload bridge compatible with Antigravity Aux Pane across
// Linux, Windows, and macOS (avoids Windows sidecar_sdk ESM resolution bugs).
const HOST_PRELOAD = `(() => {
  if (typeof window.sidecar?.fetch === 'function') return;
  const token = new URLSearchParams(window.location.search).get('token');
  const bridge = window.sidecar || (window.sidecar = {});
  bridge.fetch = async (path, options = {}) => {
    const url = new URL(path, window.location.href);
    if (url.origin !== window.location.origin) {
      throw new TypeError('Expected a same-origin panel URL');
    }
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type') && options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) headers.set('X-Sidecar-Token', token);
    return window.fetch(url, {
      ...options,
      headers,
      mode: 'same-origin',
      credentials: 'same-origin',
      redirect: 'error',
    });
  };
})();\n`;

class PanelError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function reject(status, code, message) {
  throw new PanelError(status, code, message);
}

function matchesSecret(input, secret) {
  if (typeof input !== 'string' || !secret) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

let cachedVersion = null;
async function readPackageVersion() {
  if (cachedVersion) return cachedVersion;
  try {
    const raw = JSON.parse(await readFile(PKG_FILE, 'utf8'));
    cachedVersion = typeof raw?.version === 'string' ? raw.version : '0.1.3';
  } catch {
    cachedVersion = '0.1.3';
  }
  return cachedVersion;
}

function checkCaller(req, { preview, api, authenticated }) {
  const { host, origin, 'sec-fetch-site': site } = req.headers;
  const local = LOCAL_AUTHORITY.exec(host || '');
  if (
    !local ||
    (local[1] && (+local[1] < 1 || +local[1] > 65535)) ||
    (preview && Number(local[1] || 80) !== req.socket.localPort)
  ) {
    reject(403, 'FORBIDDEN_ORIGIN', '非本机面板请求。');
  }
  if (!api) return;
  if (site && site !== 'same-origin' && site !== 'none') {
    reject(403, 'FORBIDDEN_ORIGIN', '不接受跨源面板请求。');
  }
  if (
    origin === undefined ||
    origin === `http://${host}` ||
    (!preview && origin === `https://${host}`)
  ) {
    return;
  }
  if (
    !preview &&
    authenticated &&
    site === 'same-origin' &&
    /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i.test(origin)
  ) {
    return;
  }
  reject(403, 'FORBIDDEN_ORIGIN', '不接受跨源面板请求。');
}

async function readJsonBody(req) {
  const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    reject(415, 'UNSUPPORTED_MEDIA_TYPE', '请求体必须为 JSON。');
  }
  if (Number(req.headers['content-length']) > MAX_BODY) {
    reject(413, 'PAYLOAD_TOO_LARGE', '请求体过大。');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_BODY) reject(413, 'PAYLOAD_TOO_LARGE', '请求体过大。');
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    reject(400, 'INVALID_JSON', '无效的 JSON。');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    reject(400, 'INVALID_JSON', '请求体必须为 JSON 对象。');
  }
  return data;
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

const DEFAULT_ACTIONS = {
  readConfig: () => readConfig(),
  writeConfig: (patch) => writeConfig(patch),
  resetConfig: () => resetConfig(),
  getRuntimeState: () => ({
    connected: false,
    port: null,
    targetCount: 0,
    targets: [],
  }),
  onConfigUpdated: () => {},
  triggerMascotAction: async () => ({ ok: false, triggered: 0, reason: 'daemon-not-attached' }),
};

function createPanelHandler({ preview, uiToken, actions }) {
  const csrfToken = randomBytes(32).toString('base64url');
  let memoryConfig = preview ? sanitizeConfig(DEFAULT_CONFIG) : null;

  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const rawUrl = req.url || '/';
    const qIdx = rawUrl.indexOf('?');
    const path = qIdx === -1 ? rawUrl : rawUrl.slice(0, qIdx);
    const query = new URLSearchParams(qIdx === -1 ? '' : rawUrl.slice(qIdx + 1));

    try {
      const apiMethod = API_METHODS.get(path);
      const tokenCandidate = req.headers['x-sidecar-token'] || query.get('token');
      const authenticated = matchesSecret(tokenCandidate, uiToken);

      checkCaller(req, { preview, api: Boolean(apiMethod), authenticated });

      if (!apiMethod && path !== '/preload.js' && !STATIC_ASSETS.has(path)) {
        reject(404, 'NOT_FOUND', '接口不存在。');
      }

      const expectedMethod = apiMethod || 'GET';
      if (req.method !== expectedMethod) {
        res.setHeader('Allow', expectedMethod);
        reject(405, 'METHOD_NOT_ALLOWED', '不支持此请求方法。');
      }

      if (!apiMethod) {
        const asset = STATIC_ASSETS.get(path);
        const content = asset
          ? await readFile(asset[0])
          : preview
            ? ''
            : HOST_PRELOAD;
        const mime = asset ? asset[1] : 'application/javascript';
        if (path === '/') {
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'" +
              (preview ? "; frame-ancestors 'none'" : ''),
          );
        }
        res.writeHead(200, { 'Content-Type': `${mime}; charset=utf-8` });
        res.end(content);
        return;
      }

      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      if ([...query.keys()].some((k) => k !== 'token') || query.getAll('token').length > 1) {
        reject(400, 'INVALID_QUERY', '接口不接受多余查询参数。');
      }

      if (apiMethod === 'GET') {
        const [version, config, runtime] = await Promise.all([
          readPackageVersion(),
          preview ? memoryConfig : Promise.resolve(actions.readConfig()),
          Promise.resolve(actions.getRuntimeState()),
        ]);
        sendJson(res, 200, {
          version,
          preview,
          platform: process.platform,
          config,
          defaults: DEFAULT_CONFIG,
          runtime: {
            connected: Boolean(runtime?.connected),
            port: runtime?.port ?? null,
            targetCount: Number(runtime?.targetCount) || 0,
            targets: Array.isArray(runtime?.targets) ? runtime.targets : [],
          },
          csrfToken,
        });
        return;
      }

      if (!preview && uiToken && !authenticated) {
        reject(401, 'UNAUTHORIZED', '宿主令牌无效，请从 AGY 重新打开面板。');
      }

      const body = await readJsonBody(req);
      if (!matchesSecret(body.csrfToken, csrfToken)) {
        reject(403, 'INVALID_CSRF', '面板令牌无效，请刷新后重试。');
      }

      if (path === '/api/config') {
        if (!body.patch || typeof body.patch !== 'object' || Array.isArray(body.patch)) {
          reject(400, 'INVALID_PATCH', 'patch 必须为 JSON 对象。');
        }
        let nextConfig;
        if (preview) {
          memoryConfig = sanitizeConfig({ ...memoryConfig, ...body.patch });
          nextConfig = memoryConfig;
        } else {
          nextConfig = await actions.writeConfig(body.patch);
          await actions.onConfigUpdated(nextConfig);
        }
        sendJson(res, 200, { ok: true, config: nextConfig });
        return;
      }

      if (path === '/api/import') {
        if (!body.config || typeof body.config !== 'object' || Array.isArray(body.config)) {
          reject(400, 'INVALID_CONFIG', '导入配置必须为 JSON 对象。');
        }
        const cleaned = sanitizeConfig(body.config);
        let nextConfig;
        if (preview) {
          memoryConfig = cleaned;
          nextConfig = memoryConfig;
        } else {
          nextConfig = await actions.writeConfig(cleaned);
          await actions.onConfigUpdated(nextConfig);
        }
        sendJson(res, 200, { ok: true, config: nextConfig });
        return;
      }

      if (path === '/api/reset') {
        let nextConfig;
        if (preview) {
          memoryConfig = sanitizeConfig(DEFAULT_CONFIG);
          nextConfig = memoryConfig;
        } else {
          nextConfig = await actions.resetConfig();
          await actions.onConfigUpdated(nextConfig);
        }
        sendJson(res, 200, { ok: true, config: nextConfig });
        return;
      }

      if (path === '/api/mascot-action') {
        const action = typeof body.action === 'string' ? body.action.trim() : '';
        if (!ALLOWED_MASCOT_ACTIONS.has(action)) {
          reject(400, 'INVALID_ACTION', '未知的桌宠互动动作。');
        }
        if (preview) {
          sendJson(res, 200, { ok: true, triggered: 0, preview: true });
          return;
        }
        const result = await actions.triggerMascotAction(action);
        sendJson(res, 200, {
          ok: Boolean(result?.ok),
          triggered: Number(result?.triggered) || 0,
          reason: result?.reason || null,
        });
        return;
      }
    } catch (error) {
      req.resume();
      if (res.destroyed || res.headersSent) return;
      if (error instanceof PanelError && error.status === 413) {
        res.setHeader('Connection', 'close');
      }
      sendJson(res, error instanceof PanelError ? error.status : 500, {
        ok: false,
        code: error instanceof PanelError ? error.code : 'INTERNAL_ERROR',
        error: error instanceof PanelError ? error.message : '面板请求处理失败。',
      });
    }
  };
}

export function parsePanelPort(value, allowZero = false) {
  const str = String(value ?? '').trim();
  if (!/^\d{1,5}$/.test(str)) {
    throw new Error(`Invalid panel port: ${str}`);
  }
  const num = Number(str);
  if (num > 65535 || (!allowZero && num === 0)) {
    throw new Error(`Invalid panel port: ${str}`);
  }
  return num;
}

export async function startPanelServer({
  port = 0,
  preview = false,
  uiToken = '',
  actions = {},
} = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new TypeError('Invalid panel port.');
  }
  const mergedActions = { ...DEFAULT_ACTIONS, ...actions };
  const server = createServer(
    { requestTimeout: 60_000, headersTimeout: 10_000 },
    createPanelHandler({ preview: Boolean(preview), uiToken: String(uiToken || ''), actions: mergedActions }),
  );
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(port, LOOPBACK, () => {
      server.off('error', rejectListen);
      resolveListen();
    });
  });
  return server;
}

export { ALLOWED_MASCOT_ACTIONS, HOST_PRELOAD, LOOPBACK };
