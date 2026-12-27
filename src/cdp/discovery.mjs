import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { safeRealpath, stripBom } from '../config/store.mjs';

const MAX_PORT_FILE_BYTES = 4096;

const BLOCKED_URL_PREFIXES = [
  'devtools://',
  'data:',
  'about:',
  'chrome:',
  'chrome-extension:',
  'edge:',
  'blob:',
  'plugin:',
];

const BLOCKED_TITLES = new Set(['untitled', 'launchpad']);

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

const EXCLUDED_LOCAL_PATH_SEGMENTS = ['/viewer', '/sandbox', '/stream', '/api'];

const AD_ASTRA_DENIED_PATH_RE =
  /^\/(?:viewer|preview|sandbox|stream|api|assets|static|files|devtools|__devtools__|node_modules)(?:\/|$)/i;

function getEnvPortOverride() {
  const raw = process.env.AG_CDP_PORT;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

function isNumericPortString(value) {
  if (!/^\d+$/.test(value)) return false;
  const num = Number(value);
  return Number.isInteger(num) && num >= 1 && num <= 65535;
}

export function getDevToolsActivePortPath() {
  const override = getEnvPortOverride();
  if (override && !isNumericPortString(override)) {
    return path.resolve(override);
  }

  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'Antigravity', 'DevToolsActivePort');
  }

  if (process.platform === 'darwin') {
    return path.join(
      os.homedir(),
      'Library',
      'Application Support',
      'Antigravity',
      'DevToolsActivePort',
    );
  }

  const configHome = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(configHome, 'Antigravity', 'DevToolsActivePort');
}

export function parseDevToolsActivePort(text) {
  if (typeof text !== 'string') return null;

  const cleaned = stripBom(text);
  // Require at least one newline to reject half-written files
  if (!cleaned.includes('\n')) return null;

  const lines = cleaned.split(/\r?\n/);
  const portLine = (lines[0] ?? '').trim();
  if (!isNumericPortString(portLine)) return null;

  const port = Number(portLine);
  const secondLine = (lines[1] ?? '').trim();
  const wsPath = secondLine.startsWith('/') ? secondLine : null;

  return { port, wsPath };
}

export function readDevToolsActivePort(filePath) {
  if (!filePath) {
    const override = getEnvPortOverride();
    if (override && isNumericPortString(override)) {
      return { port: Number(override), wsPath: null, filePath: null };
    }
  }

  const targetPath = filePath ? path.resolve(filePath) : getDevToolsActivePortPath();
  try {
    const stat = fs.statSync(targetPath);
    if (!stat.isFile() || stat.size === 0 || stat.size > MAX_PORT_FILE_BYTES) {
      return null;
    }

    const raw = fs.readFileSync(targetPath, 'utf8');
    const parsed = parseDevToolsActivePort(raw);
    if (!parsed) return null;

    return { ...parsed, filePath: targetPath };
  } catch {
    return null;
  }
}

export function isEligibleTarget(target, options = {}) {
  if (!target || typeof target !== 'object') return false;
  if (target.type !== 'page') return false;
  if (typeof target.webSocketDebuggerUrl !== 'string' || !target.webSocketDebuggerUrl.trim()) {
    return false;
  }

  const url = typeof target.url === 'string' ? target.url.trim() : '';
  if (!url) return false;

  const lowerUrl = url.toLowerCase();
  if (BLOCKED_URL_PREFIXES.some((prefix) => lowerUrl.startsWith(prefix))) {
    return false;
  }

  const title = typeof target.title === 'string' ? target.title.trim() : '';
  const lowerTitle = title.toLowerCase();
  if (BLOCKED_TITLES.has(lowerTitle)) {
    return false;
  }

  const isAdAstraMode = Boolean(options && options.engineMode === 'ad-astra');
  if (isAdAstraMode) {
    if (
      lowerUrl.startsWith('vscode-file://') ||
      lowerUrl.startsWith('app://') ||
      lowerUrl.startsWith('file://')
    ) {
      return false;
    }

    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return false;
      }

      const host = parsed.hostname.toLowerCase();
      if (!LOCAL_HOSTS.has(host)) {
        return false;
      }

      if (AD_ASTRA_DENIED_PATH_RE.test(parsed.pathname)) {
        return false;
      }

      return title !== '' && lowerTitle.includes('antigravity');
    } catch {
      return false;
    }
  }

  if (lowerUrl.startsWith('vscode-file://') || lowerUrl.startsWith('app://')) {
    return true;
  }

  if (lowerUrl.startsWith('file://')) {
    return /workbench|antigravity/i.test(url);
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    const host = parsed.hostname.toLowerCase();
    if (!LOCAL_HOSTS.has(host)) {
      return false;
    }

    const pathname = parsed.pathname.toLowerCase();
    if (EXCLUDED_LOCAL_PATH_SEGMENTS.some((seg) => pathname.includes(seg))) {
      return false;
    }

    return title === '' || lowerTitle.includes('antigravity');
  } catch {
    return false;
  }
}

export async function fetchVersion(port, timeoutMs = 2000) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }

  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function listEligibleTargets(port, timeoutMsOrOptions = 2000, maybeOptions = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return [];
  }

  let timeoutMs = 2000;
  let options = {};
  if (timeoutMsOrOptions && typeof timeoutMsOrOptions === 'object') {
    options = timeoutMsOrOptions;
    if (typeof timeoutMsOrOptions.timeoutMs === 'number' && timeoutMsOrOptions.timeoutMs > 0) {
      timeoutMs = timeoutMsOrOptions.timeoutMs;
    }
  } else {
    if (typeof timeoutMsOrOptions === 'number' && timeoutMsOrOptions > 0) {
      timeoutMs = timeoutMsOrOptions;
    }
    if (maybeOptions && typeof maybeOptions === 'object') {
      options = maybeOptions;
    }
  }

  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const list = await res.json();
    if (!Array.isArray(list)) return [];
    return list.filter((target) => isEligibleTarget(target, options));
  } catch {
    return [];
  }
}

function serializePortInfo(info) {
  if (!info) return '';
  return `${info.port}|${info.wsPath || ''}`;
}

export function watchDevToolsPort(onPortChange, filePath) {
  const targetPath = filePath ? path.resolve(filePath) : getDevToolsActivePortPath();
  const dir = path.dirname(targetPath);
  const fileName = path.basename(targetPath).toLowerCase();

  let closed = false;
  let timer = null;
  let watcher = null;
  let lastSerialized = serializePortInfo(readDevToolsActivePort(filePath));

  const attachWatcher = () => {
    if (closed || watcher) return;
    try {
      if (!fs.existsSync(dir)) return;
      // Resolve realpath on parent dir to avoid Windows Node 8.3 short-path watch crashes
      const realDir = safeRealpath(dir);
      watcher = fs.watch(realDir, { persistent: false }, (_eventType, changed) => {
        if (!changed || String(changed).toLowerCase() === fileName) {
          scheduleCheck();
        }
      });
      watcher.on('error', () => {
        try {
          watcher?.close();
        } catch {}
        watcher = null;
      });
    } catch {
      watcher = null;
    }
  };

  const checkNow = () => {
    if (closed) return;
    attachWatcher();
    const next = readDevToolsActivePort(filePath);
    const serialized = serializePortInfo(next);
    if (serialized !== lastSerialized) {
      lastSerialized = serialized;
      try {
        onPortChange(next);
      } catch {}
    }
  };

  const scheduleCheck = () => {
    if (closed) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(checkNow, 120);
  };

  attachWatcher();

  // 2.5s low-frequency fallback poll
  const poll = setInterval(checkNow, 2500);
  if (typeof poll.unref === 'function') poll.unref();

  return {
    close() {
      closed = true;
      if (timer) clearTimeout(timer);
      clearInterval(poll);
      try {
        watcher?.close();
      } catch {}
      watcher = null;
    },
  };
}
