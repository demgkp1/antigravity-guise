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
import {
  clearWallpaper,
  computeWallpaperId,
  readWallpaper,
  validateWallpaperDataUrl,
  writeWallpaper,
} from '../config/wallpaper-store.mjs';

const LOOPBACK = '127.0.0.1';
const LOCAL_AUTHORITY = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::(\d{1,5}))?$/i;
const MAX_BODY = 32 * 1024;
const MAX_WALLPAPER_BODY = 4 * 1024 * 1024;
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
  ['/wallpaper-palette.js', [resolve(PACKAGE_ROOT, 'src', 'browser', 'wallpaper-palette.js'), 'application/javascript']],
]);

const API_METHODS = new Map([
  ['/api/state', ['GET']],
  ['/api/config', ['POST']],
  ['/api/reset', ['POST']],
  ['/api/import', ['POST']],
  ['/api/mascot-action', ['POST']],
  ['/api/wallpaper', ['GET', 'POST']],
  ['/api/update/check', ['POST']],
  ['/api/update/apply', ['POST']],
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
    cachedVersion = typeof raw?.version === 'string' ? raw.version : '0.2.1';
  } catch {
    cachedVersion = '0.2.1';
  }
  return cachedVersion;
}

function createDefaultUpdateState(currentVersion = '0.2.1', extra = {}) {
  return {
    currentVersion,
    status: 'idle',
    latestVersion: '',
    tag: '',
    hasUpdate: false,
    releaseUrl: '',
    releaseNotes: '',
    checkedAt: 0,
    installedVersion: '',
    error: '',
    ...extra,
  };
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

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function readJsonBody(req, maxBytes = MAX_BODY) {
  const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    reject(415, 'UNSUPPORTED_MEDIA_TYPE', '请求体必须为 JSON。');
  }
  if (Number(req.headers['content-length']) > maxBytes) {
    reject(413, 'PAYLOAD_TOO_LARGE', '请求体过大。');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) reject(413, 'PAYLOAD_TOO_LARGE', '请求体过大。');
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
  readWallpaper: () => readWallpaper(),
  writeWallpaper: (dataUrl) => writeWallpaper(dataUrl),
  clearWallpaper: () => clearWallpaper(),
  getRuntimeState: () => ({
    connected: false,
    port: null,
    targetCount: 0,
    targets: [],
  }),
  onConfigUpdated: () => {},
  onWallpaperUpdated: () => {},
  triggerMascotAction: async () => ({ ok: false, triggered: 0, reason: 'daemon-not-attached' }),
  getUpdateState: async () => createDefaultUpdateState(await readPackageVersion()),
  checkUpdate: async () => createDefaultUpdateState(await readPackageVersion()),
  applyUpdate: async () => ({
    ok: false,
    error: 'updater-not-attached',
    state: createDefaultUpdateState(await readPackageVersion()),
  }),
};

function createPanelHandler({ preview, uiToken, actions }) {
  const csrfToken = randomBytes(32).toString('base64url');
  let memoryConfig = preview ? sanitizeConfig(DEFAULT_CONFIG) : null;
  let previewWallpaper = null;

  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const rawUrl = req.url || '/';
    const qIdx = rawUrl.indexOf('?');
    const path = qIdx === -1 ? rawUrl : rawUrl.slice(0, qIdx);
    const query = new URLSearchParams(qIdx === -1 ? '' : rawUrl.slice(qIdx + 1));

    try {
      const allowedMethods = API_METHODS.get(path);
      const isApi = Boolean(allowedMethods);
      const tokenCandidate = req.headers['x-sidecar-token'] || query.get('token');
      const authenticated = matchesSecret(tokenCandidate, uiToken);

      checkCaller(req, { preview, api: isApi, authenticated });

      if (!isApi && path !== '/preload.js' && !STATIC_ASSETS.has(path)) {
        reject(404, 'NOT_FOUND', '接口不存在。');
      }

      const expectedMethods = allowedMethods || ['GET'];
      if (!expectedMethods.includes(req.method)) {
        res.setHeader('Allow', expectedMethods.join(', '));
        reject(405, 'METHOD_NOT_ALLOWED', '不支持此请求方法。');
      }

      if (!isApi) {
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

      if (req.method === 'GET') {
        if (path === '/api/wallpaper') {
          const wp = preview
            ? previewWallpaper
            : await Promise.resolve(actions.readWallpaper());
          sendJson(res, 200, {
            ok: true,
            wallpaper: wp
              ? { id: wp.id, mime: wp.mime, dataUrl: wp.dataUrl, updatedAt: wp.updatedAt }
              : null,
          });
          return;
        }

        const [version, config, runtime, wp] = await Promise.all([
          readPackageVersion(),
          preview ? memoryConfig : Promise.resolve(actions.readConfig()),
          Promise.resolve(actions.getRuntimeState()),
          preview ? previewWallpaper : Promise.resolve(actions.readWallpaper()),
        ]);
        const update = preview
          ? createDefaultUpdateState(version, { preview: true })
          : await Promise.resolve(actions.getUpdateState());
        sendJson(res, 200, {
          version,
          preview,
          platform: process.platform,
          config,
          defaults: DEFAULT_CONFIG,
          wallpaperMeta: wp ? { id: wp.id, mime: wp.mime, updatedAt: wp.updatedAt } : null,
          runtime: {
            connected: Boolean(runtime?.connected),
            port: runtime?.port ?? null,
            targetCount: Number(runtime?.targetCount) || 0,
            targets: Array.isArray(runtime?.targets) ? runtime.targets : [],
          },
          update,
          csrfToken,
        });
        return;
      }

      if (!preview && uiToken && !authenticated) {
        reject(401, 'UNAUTHORIZED', '宿主令牌无效，请从 AGY 重新打开面板。');
      }

      const body = await readJsonBody(
        req,
        path === '/api/wallpaper' ? MAX_WALLPAPER_BODY : MAX_BODY,
      );
      if (!matchesSecret(body.csrfToken, csrfToken)) {
        reject(403, 'INVALID_CSRF', '面板令牌无效，请刷新后重试。');
      }

      if (path === '/api/wallpaper') {
        if (body.clear === true) {
          const basePatch = isPlainObject(body.patch) ? { ...body.patch } : {};
          const currentConfig = preview
            ? memoryConfig
            : await Promise.resolve(actions.readConfig());
          if (typeof basePatch.bgMode !== 'string' && currentConfig?.bgMode === 'wallpaper') {
            basePatch.bgMode = 'none';
          }
          basePatch.bgWallpaperId = '';

          let nextConfig;
          if (preview) {
            previewWallpaper = null;
            memoryConfig = sanitizeConfig({ ...memoryConfig, ...basePatch });
            nextConfig = memoryConfig;
          } else {
            await actions.clearWallpaper();
            nextConfig = await actions.writeConfig(basePatch);
            await actions.onWallpaperUpdated(null);
            await actions.onConfigUpdated(nextConfig);
          }
          sendJson(res, 200, { ok: true, wallpaper: null, config: nextConfig });
          return;
        }

        const checked = validateWallpaperDataUrl(body.dataUrl);
        if (!checked.ok) {
          reject(400, checked.error, checked.error);
        }

        const basePatch = isPlainObject(body.patch) ? body.patch : {};
        let saved;
        let nextConfig;
        if (preview) {
          saved = {
            id: computeWallpaperId(checked.dataUrl),
            mime: checked.mime,
            dataUrl: checked.dataUrl,
            byteLength: checked.byteLength,
            updatedAt: new Date().toISOString(),
          };
          previewWallpaper = saved;
          const nextPatch = Object.assign({}, basePatch, {
            bgWallpaperId: saved.id,
            bgMode: typeof basePatch.bgMode === 'string' ? basePatch.bgMode : 'wallpaper',
          });
          memoryConfig = sanitizeConfig({ ...memoryConfig, ...nextPatch });
          nextConfig = memoryConfig;
        } else {
          saved = await actions.writeWallpaper(checked.dataUrl);
          const nextPatch = Object.assign({}, basePatch, {
            bgWallpaperId: saved.id,
            bgMode: typeof basePatch.bgMode === 'string' ? basePatch.bgMode : 'wallpaper',
          });
          nextConfig = await actions.writeConfig(nextPatch);
          await actions.onWallpaperUpdated(saved);
          await actions.onConfigUpdated(nextConfig);
        }

        sendJson(res, 200, {
          ok: true,
          wallpaper: { id: saved.id, mime: saved.mime, updatedAt: saved.updatedAt },
          config: nextConfig,
        });
        return;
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

      if (path === '/api/update/check') {
        if (preview) {
          const version = await readPackageVersion();
          sendJson(res, 200, {
            ok: false,
            preview: true,
            error: 'PREVIEW_UNSUPPORTED',
            update: createDefaultUpdateState(version, { preview: true }),
          });
          return;
        }
        const update = await actions.checkUpdate({ force: true });
        sendJson(res, 200, { ok: true, update });
        return;
      }

      if (path === '/api/update/apply') {
        if (preview) {
          const version = await readPackageVersion();
          sendJson(res, 200, {
            ok: false,
            preview: true,
            error: 'PREVIEW_UNSUPPORTED',
            update: createDefaultUpdateState(version, { preview: true }),
          });
          return;
        }
        const result = await actions.applyUpdate();
        const update = result?.state || (await actions.getUpdateState());
        sendJson(res, result?.ok ? 200 : 500, {
          ok: Boolean(result?.ok),
          error: result?.error || '',
          update,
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
