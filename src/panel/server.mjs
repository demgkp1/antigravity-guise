import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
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
import {
  AD_ASTRA_PHASES,
  AD_ASTRA_VERSION,
  DEFAULT_AD_ASTRA_CONFIG,
  hasAdAstraArtifacts,
  readAdAstraConfig,
  readAdAstraRuntimeState,
  sanitizeAdAstraConfig,
  writeAdAstraConfig,
} from '../daemon/ad-astra-bridge.mjs';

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
const ALLOWED_AD_ASTRA_ACTIONS = new Set([
  'replay_boot',
  'test_shockwave',
  'reset_defaults',
]);

const PACKAGE_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const UI_DIR = resolve(PACKAGE_ROOT, 'sidecars', 'daemon', 'ui');
const LOGO_FILE = resolve(PACKAGE_ROOT, 'assets', 'logo.svg');
const GEMINI_PET_DIR = resolve(PACKAGE_ROOT, 'assets', 'gemini-pet');
const GEMINI_PET_ROUTE_RE = /^\/assets\/gemini-pet\/([a-z0-9_]+\.(?:png|webp))$/;
const PKG_FILE = resolve(PACKAGE_ROOT, 'package.json');
const AD_ASTRA_VENDOR_DIR = resolve(PACKAGE_ROOT, 'vendor', 'ad-astra');
const AD_ASTRA_STUDIO_CORE_FILE = resolve(AD_ASTRA_VENDOR_DIR, 'studio-core.mjs');
const AD_ASTRA_PANEL_STUDIO_DIR = resolve(AD_ASTRA_VENDOR_DIR, 'panel-studio');
const AD_ASTRA_PANEL_STUDIO_HTML = resolve(AD_ASTRA_PANEL_STUDIO_DIR, 'studio.html');

const AD_ASTRA_STUDIO_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'";

const STUDIO_MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.mjs', 'application/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
  ['.svg', 'image/svg+xml; charset=utf-8'],
  ['.png', 'image/png'],
  ['.json', 'application/json; charset=utf-8'],
]);

const STATIC_ASSETS = new Map([
  ['/', [resolve(UI_DIR, 'index.html'), 'text/html']],
  ['/app.js', [resolve(UI_DIR, 'app.js'), 'application/javascript']],
  ['/style.css', [resolve(UI_DIR, 'style.css'), 'text/css']],
  ['/logo.svg', [LOGO_FILE, 'image/svg+xml']],
  ['/wallpaper-palette.js', [resolve(PACKAGE_ROOT, 'src', 'browser', 'wallpaper-palette.js'), 'application/javascript']],
]);

const API_METHODS = new Map([
  ['/api/state', ['GET']],
  ['/api/config', ['PATCH', 'POST']],
  ['/api/reset', ['POST']],
  ['/api/import', ['POST']],
  ['/api/mascot-action', ['POST']],
  ['/api/wallpaper', ['GET', 'POST']],
  ['/api/update/check', ['POST']],
  ['/api/update/apply', ['POST']],
  ['/api/ad-astra/snapshot', ['GET']],
  ['/api/ad-astra/status', ['GET']],
  ['/api/ad-astra/config', ['PATCH', 'POST']],
  ['/api/ad-astra/action', ['POST']],
  ['/api/ad-astra/ensure-mount', ['POST']],
  ['/api/ad-astra/data-pack', ['POST']],
  ['/api/ad-astra/updates/check', ['GET', 'POST']],
  ['/api/ad-astra/updates/install', ['POST']],
]);

const ALLOW_EMPTY_JSON_PATHS = new Set([
  '/api/ad-astra/ensure-mount',
  '/api/ad-astra/data-pack',
  '/api/ad-astra/updates/check',
  '/api/ad-astra/updates/install',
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
    cachedVersion = typeof raw?.version === 'string' ? raw.version : '0.6.0';
  } catch {
    cachedVersion = '0.6.0';
  }
  return cachedVersion;
}

let cachedStudioCore = null;
async function loadAdAstraStudioCore() {
  if (cachedStudioCore) return cachedStudioCore;
  if (!existsSync(AD_ASTRA_STUDIO_CORE_FILE)) return null;
  try {
    const mod = await import(pathToFileURL(AD_ASTRA_STUDIO_CORE_FILE).href);
    if (mod && typeof mod === 'object') {
      cachedStudioCore = mod;
      return cachedStudioCore;
    }
  } catch {
    // Gracefully fall back to ad-astra-bridge.mjs when studio-core.mjs is unavailable
  }
  return null;
}

function hasAdAstraPanelStudio() {
  return existsSync(AD_ASTRA_PANEL_STUDIO_HTML);
}

function resolveAdAstraStudioAsset(reqPath) {
  let relSubPath;
  if (
    reqPath === '/ad-astra-studio' ||
    reqPath === '/ad-astra-studio/' ||
    reqPath === '/ad-astra-studio/index.html' ||
    reqPath === '/ad-astra-studio/studio.html'
  ) {
    relSubPath = 'studio.html';
  } else {
    const rawSub = reqPath.slice('/ad-astra-studio/'.length);
    let decoded;
    try {
      decoded = decodeURIComponent(rawSub);
    } catch {
      reject(400, 'INVALID_PATH', '无效的静态资源路径。');
    }
    if (
      !decoded ||
      decoded.includes('\0') ||
      decoded.includes('\\') ||
      decoded.startsWith('/') ||
      decoded.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')
    ) {
      reject(404, 'NOT_FOUND', '静态资源不存在。');
    }
    relSubPath = decoded;
  }

  const filePath = resolve(AD_ASTRA_PANEL_STUDIO_DIR, relSubPath);
  const basePrefix = AD_ASTRA_PANEL_STUDIO_DIR.endsWith(sep)
    ? AD_ASTRA_PANEL_STUDIO_DIR
    : `${AD_ASTRA_PANEL_STUDIO_DIR}${sep}`;
  if (!filePath.startsWith(basePrefix)) {
    reject(404, 'NOT_FOUND', '静态资源不存在。');
  }

  const mime = STUDIO_MIME_TYPES.get(extname(filePath).toLowerCase());
  if (!mime) {
    reject(404, 'NOT_FOUND', '不支持的静态资源类型。');
  }

  return { filePath, mime };
}

function buildFallbackAdAstraRuntimeStatus(runtimeState) {
  const state = runtimeState?.state && typeof runtimeState.state === 'object' ? runtimeState.state : null;
  const deploy = runtimeState?.deploy && typeof runtimeState.deploy === 'object' ? runtimeState.deploy : null;
  const isCdpGuise = deploy?.mode === 'cdp-guise' || state?.mode === 'cdp-guise';
  const hasDeploy = Boolean(deploy && typeof deploy.overlayDistDir === 'string');
  const rawTargets =
    state?.targetCount ??
    state?.connectedTargets ??
    deploy?.targetCount ??
    deploy?.connectedTargets;
  const targetCount =
    typeof rawTargets === 'number' && Number.isFinite(rawTargets)
      ? Math.max(0, Math.floor(rawTargets))
      : 0;
  const updatedAt =
    (deploy && typeof deploy.updatedAt === 'string' && deploy.updatedAt) ||
    (state && typeof state.updatedAt === 'string' && state.updatedAt) ||
    (state && typeof state.updated_at === 'string' && state.updated_at) ||
    '';
  const homeDir = runtimeState?.statePath ? resolve(runtimeState.statePath, '..') : '';
  const configPath = homeDir ? resolve(homeDir, 'config.json') : '';
  const autoInjectStatus = isCdpGuise
    ? {
        state: 'cdp-guise',
        message: 'Hot-synced via AGY Guise pure CDP daemon; no restart required.',
      }
    : {
        state: 'skipped',
        message: 'Waiting for AGY Guise CDP daemon sync.',
      };

  return {
    homeDir,
    autoInjectStatus,
    autoInjectState: autoInjectStatus.state,
    configPath,
    deploySynced: isCdpGuise || hasDeploy,
    overlayDistDir: deploy && typeof deploy.overlayDistDir === 'string' ? deploy.overlayDistDir : '',
    asarPatched: isCdpGuise,
    asarReadOnly: false,
    installed: isCdpGuise || hasDeploy,
    injected: isCdpGuise,
    needsRestart: false,
    mode: isCdpGuise ? 'cdp-guise' : 'unmounted',
    targetCount,
    antigravityVersion:
      (deploy && typeof deploy.antigravityVersion === 'string' && deploy.antigravityVersion) ||
      (state && typeof state.antigravityVersion === 'string' && state.antigravityVersion) ||
      (isCdpGuise ? 'CDP-Guise' : 'unknown'),
    studioVersion: AD_ASTRA_VERSION,
    updatedAt,
    companions: [],
  };
}

function normalizeStudioSnapshot(rawSnapshot, { studioCore = null, fallbackConfig = null, runtimeState = null } = {}) {
  const base = rawSnapshot && typeof rawSnapshot === 'object' ? rawSnapshot : {};
  const config = base.config || fallbackConfig || readAdAstraConfig();
  const presets = Array.isArray(base.presets) && base.presets.length > 0
    ? base.presets
    : Array.isArray(studioCore?.PRESETS) && studioCore.PRESETS.length > 0
      ? studioCore.PRESETS
      : AD_ASTRA_PHASES.map((id) => ({ id }));
  const runtimeStatusBase = base.runtimeStatus || buildFallbackAdAstraRuntimeStatus(runtimeState || readAdAstraRuntimeState());
  const companions = Array.isArray(base.companions)
    ? base.companions
    : Array.isArray(runtimeStatusBase?.companions)
      ? runtimeStatusBase.companions
      : [];

  return {
    ...base,
    config,
    presets,
    runtimeStatus: {
      ...runtimeStatusBase,
      companions,
    },
    companions,
  };
}

function buildManagedAdAstraUpdateCheck(channel, locale) {
  const normalizedChannel = channel === 'beta' ? 'beta' : 'stable';
  const isZh = locale !== 'en';
  const message = isZh
    ? '更新由 AGY Guise 插件统一管理，已禁用上游 GitHub 覆盖下载。'
    : 'Updates are managed by the AGY Guise plugin; upstream GitHub overwrite is disabled.';
  return {
    ok: true,
    status: 'up_to_date',
    currentVersion: AD_ASTRA_VERSION,
    latestVersion: AD_ASTRA_VERSION,
    hasUpdate: false,
    channel: normalizedChannel,
    releaseTag: `v${AD_ASTRA_VERSION} (AGY Guise)`,
    isPrerelease: false,
    latestCommitSha: '',
    latestCommitMessage: message,
    publishedAt: '',
    releaseUrl: 'https://github.com/demgkp1/antigravity-guise',
    repoUrl: 'https://github.com/demgkp1/antigravity-guise',
    checkedAt: new Date().toISOString(),
    canDirectInstall: false,
    managedBy: 'agy-guise',
    message,
  };
}

function createDefaultUpdateState(currentVersion = '0.6.0', extra = {}) {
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

async function readJsonBody(req, maxBytes = MAX_BODY, { allowEmpty = false } = {}) {
  const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json' && !(allowEmpty && !contentType)) {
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
  if (size === 0 && allowEmpty) {
    return {};
  }
  if (contentType !== 'application/json') {
    reject(415, 'UNSUPPORTED_MEDIA_TYPE', '请求体必须为 JSON。');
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
  let previewAdAstraConfig = null;

  async function buildAdAstraSnapshot({ studioCoreOverride, configOverride, runtimeStateOverride } = {}) {
    const studioCore =
      studioCoreOverride !== undefined ? studioCoreOverride : await loadAdAstraStudioCore();
    const effectiveOverride = configOverride || (preview && previewAdAstraConfig ? previewAdAstraConfig : null);
    if (studioCore && typeof studioCore.buildStudioSnapshot === 'function') {
      const raw = await Promise.resolve(studioCore.buildStudioSnapshot());
      const normalized = normalizeStudioSnapshot(raw, {
        studioCore,
        fallbackConfig: effectiveOverride,
        runtimeState: runtimeStateOverride,
      });
      if (effectiveOverride) {
        return { ...normalized, config: effectiveOverride };
      }
      return normalized;
    }
    const runtimeState = runtimeStateOverride || (await Promise.resolve(readAdAstraRuntimeState()));
    const config = effectiveOverride || (await Promise.resolve(readAdAstraConfig()));
    return normalizeStudioSnapshot(
      { config },
      { studioCore, fallbackConfig: config, runtimeState },
    );
  }

  async function ensureAdAstraEnabledIfDisabled() {
    if (preview) {
      const currentAstra = previewAdAstraConfig || (await Promise.resolve(readAdAstraConfig()));
      if (currentAstra?.enabled === false) {
        previewAdAstraConfig = sanitizeAdAstraConfig({ ...currentAstra, enabled: true }, currentAstra);
      }
      return previewAdAstraConfig || currentAstra;
    }

    const studioCore = await loadAdAstraStudioCore();
    const currentAstra =
      studioCore && typeof studioCore.readConfig === 'function'
        ? await Promise.resolve(studioCore.readConfig())
        : await Promise.resolve(readAdAstraConfig());
    if (currentAstra?.enabled !== false) {
      return currentAstra;
    }

    let updatedConfig;
    if (studioCore && typeof studioCore.updateConfig === 'function') {
      const snap = await Promise.resolve(studioCore.updateConfig({ enabled: true }));
      updatedConfig = snap?.config || { ...currentAstra, enabled: true };
    } else {
      updatedConfig = await Promise.resolve(writeAdAstraConfig({ enabled: true }));
    }
    if (typeof actions.onAdAstraUpdated === 'function') {
      await actions.onAdAstraUpdated(updatedConfig);
    }
    return updatedConfig;
  }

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

      const petMatch = !isApi ? GEMINI_PET_ROUTE_RE.exec(path) : null;
      const isAdAstraStudioRoute =
        !isApi && (path === '/ad-astra-studio' || path.startsWith('/ad-astra-studio/'));
      if (
        !isApi &&
        !petMatch &&
        !isAdAstraStudioRoute &&
        path !== '/preload.js' &&
        !STATIC_ASSETS.has(path)
      ) {
        reject(404, 'NOT_FOUND', '接口不存在。');
      }

      const expectedMethods = allowedMethods || ['GET'];
      if (!expectedMethods.includes(req.method)) {
        res.setHeader('Allow', expectedMethods.join(', '));
        reject(405, 'METHOD_NOT_ALLOWED', '不支持此请求方法。');
      }

      if (petMatch) {
        const fileName = petMatch[1];
        const filePath = resolve(GEMINI_PET_DIR, fileName);
        if (!filePath.startsWith(GEMINI_PET_DIR)) {
          reject(404, 'NOT_FOUND', '素材不存在。');
        }
        let buf;
        try {
          buf = await readFile(filePath);
        } catch (err) {
          if (err && err.code === 'ENOENT') reject(404, 'NOT_FOUND', '素材不存在。');
          throw err;
        }
        const mime = fileName.endsWith('.webp') ? 'image/webp' : 'image/png';
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': String(buf.length),
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Allow-Origin': '*',
          'Cross-Origin-Resource-Policy': 'cross-origin',
        });
        res.end(buf);
        return;
      }

      if (isAdAstraStudioRoute) {
        const { filePath, mime } = resolveAdAstraStudioAsset(path);
        let buf;
        try {
          buf = await readFile(filePath);
        } catch (err) {
          if (err && (err.code === 'ENOENT' || err.code === 'EISDIR' || err.code === 'ENOTDIR')) {
            reject(404, 'NOT_FOUND', 'Ad Astra Studio 资源尚未构建或不存在。');
          }
          throw err;
        }
        res.setHeader(
          'Content-Security-Policy',
          AD_ASTRA_STUDIO_CSP + (preview ? "; frame-ancestors 'self'" : ''),
        );
        if (preview) {
          res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        }
        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': String(buf.length),
        });
        res.end(buf);
        return;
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
            "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'" +
              (preview ? "; frame-ancestors 'none'" : ''),
          );
        }
        res.writeHead(200, { 'Content-Type': `${mime}; charset=utf-8` });
        res.end(content);
        return;
      }

      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      const allowedQueryKeys =
        path === '/api/ad-astra/updates/check' ? new Set(['token', 'channel']) : new Set(['token']);
      if (
        [...query.keys()].some((k) => !allowedQueryKeys.has(k)) ||
        query.getAll('token').length > 1
      ) {
        reject(400, 'INVALID_QUERY', '接口不接受多余查询参数。');
      }

      if (req.method === 'GET') {
        if (path === '/api/ad-astra/snapshot') {
          const snapshot = await buildAdAstraSnapshot();
          sendJson(res, 200, { ok: true, ...snapshot });
          return;
        }

        if (path === '/api/ad-astra/status') {
          const currentConfig = preview
            ? memoryConfig
            : await Promise.resolve(actions.readConfig());
          const [available, runtimeState] = await Promise.all([
            Promise.resolve(hasAdAstraArtifacts()),
            Promise.resolve(readAdAstraRuntimeState()),
          ]);
          const snapshot = await buildAdAstraSnapshot({ runtimeStateOverride: runtimeState });
          sendJson(res, 200, {
            ok: true,
            available: Boolean(available),
            panelAvailable: hasAdAstraPanelStudio(),
            engineMode: currentConfig?.engineMode || 'guise',
            phases: AD_ASTRA_PHASES,
            config: snapshot.config,
            runtimeState,
            snapshot,
          });
          return;
        }

        if (path === '/api/ad-astra/updates/check') {
          const snapshot = await buildAdAstraSnapshot();
          const channel = query.get('channel') || snapshot.config?.updateChannel || 'stable';
          sendJson(res, 200, buildManagedAdAstraUpdateCheck(channel, snapshot.config?.locale));
          return;
        }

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
        { allowEmpty: ALLOW_EMPTY_JSON_PATHS.has(path) },
      );
      const csrfCandidate =
        typeof body.csrfToken === 'string' && body.csrfToken
          ? body.csrfToken
          : typeof req.headers['x-csrf-token'] === 'string'
            ? req.headers['x-csrf-token']
            : '';
      if (!matchesSecret(csrfCandidate, csrfToken)) {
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
        const prevEngineMode =
          body.patch.engineMode === 'ad-astra'
            ? (preview
                ? memoryConfig?.engineMode
                : (await Promise.resolve(actions.readConfig()))?.engineMode) || 'guise'
            : null;
        const switchingGuiseToAdAstra =
          body.patch.engineMode === 'ad-astra' && prevEngineMode === 'guise';

        let nextConfig;
        if (preview) {
          memoryConfig = sanitizeConfig({ ...memoryConfig, ...body.patch });
          nextConfig = memoryConfig;
          if (switchingGuiseToAdAstra) {
            await ensureAdAstraEnabledIfDisabled();
          }
        } else {
          nextConfig = await actions.writeConfig(body.patch);
          if (switchingGuiseToAdAstra) {
            await ensureAdAstraEnabledIfDisabled();
          }
          await actions.onConfigUpdated(nextConfig);
        }
        sendJson(res, 200, { ok: true, config: nextConfig });
        return;
      }

      if (path === '/api/ad-astra/config') {
        let patch;
        if (body.patch !== undefined) {
          if (!isPlainObject(body.patch)) {
            reject(400, 'INVALID_PATCH', 'patch 必须为 JSON 对象。');
          }
          patch = body.patch;
        } else {
          const { csrfToken: _csrf, ...rest } = body;
          patch = rest;
        }
        if (patch.enabled !== undefined && typeof patch.enabled !== 'boolean') {
          reject(400, 'INVALID_PATCH', 'enabled 必须为布尔值。');
        }
        if (patch.preset !== undefined && typeof patch.preset !== 'string') {
          reject(400, 'INVALID_PATCH', 'preset 必须为字符串。');
        }

        const studioCore = await loadAdAstraStudioCore();
        let snapshot;
        if (preview) {
          const base = previewAdAstraConfig || (await Promise.resolve(readAdAstraConfig()));
          previewAdAstraConfig = sanitizeAdAstraConfig(
            {
              ...patch,
              revision: (Number(base?.revision) || 1) + 1,
              updatedAt: new Date().toISOString(),
            },
            base,
          );
          snapshot = await buildAdAstraSnapshot({
            studioCoreOverride: studioCore,
            configOverride: previewAdAstraConfig,
          });
        } else if (studioCore && typeof studioCore.updateConfig === 'function') {
          let rawSnapshot;
          try {
            rawSnapshot = await Promise.resolve(studioCore.updateConfig(patch));
          } catch (err) {
            reject(400, 'INVALID_PATCH', err?.message || '无效的 Ad Astra 配置更新。');
          }
          snapshot = normalizeStudioSnapshot(rawSnapshot, { studioCore });
          if (typeof actions.onAdAstraUpdated === 'function') {
            await actions.onAdAstraUpdated(snapshot.config);
          }
        } else {
          const config = await Promise.resolve(writeAdAstraConfig(patch));
          if (typeof actions.onAdAstraUpdated === 'function') {
            await actions.onAdAstraUpdated(config);
          }
          snapshot = await buildAdAstraSnapshot({
            studioCoreOverride: studioCore,
            configOverride: config,
          });
        }
        const runtimeState = await Promise.resolve(readAdAstraRuntimeState());
        sendJson(res, 200, { ok: true, ...snapshot, runtimeState });
        return;
      }

      if (path === '/api/ad-astra/action') {
        const action = typeof body.action === 'string' ? body.action.trim() : '';
        if (!ALLOWED_AD_ASTRA_ACTIONS.has(action)) {
          reject(400, 'INVALID_ACTION', '未知的 Ad Astra 动作。');
        }
        const studioCore = await loadAdAstraStudioCore();
        let snapshot;
        if (preview) {
          const base = previewAdAstraConfig || (await Promise.resolve(readAdAstraConfig()));
          if (action === 'reset_defaults') {
            previewAdAstraConfig = sanitizeAdAstraConfig(
              {
                ...DEFAULT_AD_ASTRA_CONFIG,
                revision: (Number(base?.revision) || 1) + 1,
                updatedAt: new Date().toISOString(),
                pendingCommand: null,
              },
              DEFAULT_AD_ASTRA_CONFIG,
            );
          } else {
            previewAdAstraConfig = sanitizeAdAstraConfig(
              {
                ...base,
                revision: (Number(base?.revision) || 1) + 1,
                updatedAt: new Date().toISOString(),
                pendingCommand: {
                  id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                  type: action,
                  issuedAt: Date.now(),
                },
              },
              base,
            );
          }
          snapshot = await buildAdAstraSnapshot({
            studioCoreOverride: studioCore,
            configOverride: previewAdAstraConfig,
          });
        } else if (studioCore && typeof studioCore.triggerAction === 'function') {
          const rawSnapshot = await Promise.resolve(studioCore.triggerAction(action));
          snapshot = normalizeStudioSnapshot(rawSnapshot, { studioCore });
          if (typeof actions.onAdAstraUpdated === 'function') {
            await actions.onAdAstraUpdated(snapshot.config);
          }
        } else {
          const nextConfig =
            action === 'reset_defaults'
              ? await Promise.resolve(
                  writeAdAstraConfig({
                    ...DEFAULT_AD_ASTRA_CONFIG,
                    pendingCommand: null,
                  }),
                )
              : await Promise.resolve(
                  writeAdAstraConfig({
                    pendingCommand: {
                      id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                      type: action,
                      issuedAt: Date.now(),
                    },
                  }),
                );
          if (typeof actions.onAdAstraUpdated === 'function') {
            await actions.onAdAstraUpdated(nextConfig);
          }
          snapshot = await buildAdAstraSnapshot({
            studioCoreOverride: studioCore,
            configOverride: nextConfig,
          });
        }
        sendJson(res, 200, { ok: true, action, ...snapshot });
        return;
      }

      if (path === '/api/ad-astra/ensure-mount') {
        if (preview) {
          memoryConfig = sanitizeConfig({ ...memoryConfig, engineMode: 'ad-astra' });
          await ensureAdAstraEnabledIfDisabled();
        } else {
          const nextConfig = await actions.writeConfig({ engineMode: 'ad-astra' });
          await ensureAdAstraEnabledIfDisabled();
          await actions.onConfigUpdated(nextConfig);
        }
        const snapshot = await buildAdAstraSnapshot();
        sendJson(res, 200, {
          ok: true,
          state: 'patched',
          status: 'ready',
          injected: true,
          mode: 'cdp-guise',
          needsRestart: false,
          message: 'Track A is synced via AGY Guise pure CDP.',
          ...snapshot,
        });
        return;
      }

      if (path === '/api/ad-astra/data-pack') {
        if (preview) {
          const snapshot = await buildAdAstraSnapshot();
          sendJson(res, 200, {
            ok: false,
            preview: true,
            message: 'Preview mode does not support installing the data display pack.',
            ...snapshot,
          });
          return;
        }
        const studioCore = await loadAdAstraStudioCore();
        if (!studioCore || typeof studioCore.installDataDisplayPack !== 'function') {
          const snapshot = await buildAdAstraSnapshot({ studioCoreOverride: studioCore });
          sendJson(res, 503, {
            ok: false,
            code: 'STUDIO_CORE_UNAVAILABLE',
            error: 'Ad Astra studio-core 未构建，请运行 npm run build:ad-astra。',
            message: 'Ad Astra studio-core is not built yet. Run npm run build:ad-astra.',
            ...snapshot,
          });
          return;
        }
        const result = await Promise.resolve(studioCore.installDataDisplayPack());
        const snapshot = await buildAdAstraSnapshot({ studioCoreOverride: studioCore });
        sendJson(res, 200, {
          ok: true,
          ...(result && typeof result === 'object' ? result : {}),
          ...snapshot,
        });
        return;
      }

      if (path === '/api/ad-astra/updates/check') {
        const snapshot = await buildAdAstraSnapshot();
        const channel =
          typeof body.channel === 'string' && body.channel
            ? body.channel
            : snapshot.config?.updateChannel || 'stable';
        sendJson(res, 200, buildManagedAdAstraUpdateCheck(channel, snapshot.config?.locale));
        return;
      }

      if (path === '/api/ad-astra/updates/install') {
        sendJson(res, 200, {
          ok: false,
          previousVersion: AD_ASTRA_VERSION,
          installedVersion: AD_ASTRA_VERSION,
          overlayUpdated: false,
          pluginUpdated: false,
          asarPatched: true,
          needsAsarPatch: false,
          restartRequired: false,
          backupDir: '',
          releaseUrl: 'https://github.com/demgkp1/antigravity-guise',
          managedBy: 'agy-guise',
          message: 'Updates are managed by AGY Guise.',
        });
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
