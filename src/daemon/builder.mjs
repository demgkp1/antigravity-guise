import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONFIG, sanitizeConfig, stripBom } from '../config/store.mjs';

export const BINDING_NAME = '__agyGuiseCall';
export const BUILD_VERSION = '0.6.0';

const DEFAULT_ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const CSS_FILES = [
  ['src', 'browser', 'skin', 'tokens.css'],
  ['src', 'browser', 'skin', 'surfaces.css'],
  ['src', 'browser', 'skin', 'effects.css'],
];

const JS_FILES = [
  ['src', 'browser', 'pulse-skinner.js'],
  ['src', 'browser', 'dual-mascot-rig.js'],
  ['src', 'browser', 'gemini-pet-rig.js'],
  ['src', 'browser', 'mascot.js'],
  ['src', 'browser', 'wallpaper-palette.js'],
  ['src', 'browser', 'scene-bg.js'],
  ['src', 'browser', 'aura.js'],
  ['src', 'browser', 'ripple-field.js'],
  ['src', 'browser', 'stream-feather.js'],
  ['src', 'browser', 'turn-smooth-scroll.js'],
  ['src', 'browser', 'settings-drawer.js'],
  ['src', 'browser', 'runtime.js'],
];

export const TEARDOWN_EXPRESSION = `(function() {
  try {
    if (typeof window !== 'undefined' && window.__agyGuise) {
      if (typeof window.__agyGuise.destroy === 'function') {
        window.__agyGuise.destroy();
      }
      try {
        delete window.__agyGuise;
      } catch (e) {
        window.__agyGuise = undefined;
      }
    }
    return { removed: true };
  } catch (err) {
    return { removed: false, error: String(err && err.message ? err.message : err) };
  }
})();`;

export function serializeBootstrapJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function loadBrowserSources(rootDir = DEFAULT_ROOT_DIR) {
  const resolvedRoot = path.resolve(rootDir || DEFAULT_ROOT_DIR);

  const cssParts = CSS_FILES.map((segments) => {
    const filePath = path.join(resolvedRoot, ...segments);
    return stripBom(fs.readFileSync(filePath, 'utf8'));
  });

  const jsParts = JS_FILES.map((segments) => {
    const filePath = path.join(resolvedRoot, ...segments);
    const content = stripBom(fs.readFileSync(filePath, 'utf8'));
    return `// --- ${segments.join('/')} ---\n${content}`;
  });

  const css = cssParts.join('\n\n');
  const js = jsParts.join('\n\n');

  const codeHash = crypto
    .createHash('sha256')
    .update(css, 'utf8')
    .update('\n/*---JS---*/\n', 'utf8')
    .update(js, 'utf8')
    .digest('hex')
    .slice(0, 12);

  return {
    rootDir: resolvedRoot,
    css,
    js,
    codeHash,
  };
}

export function detectWindowManager(env = process.env) {
  if (!env || typeof env !== 'object') return '';
  if (typeof env.NIRI_SOCKET === 'string' && env.NIRI_SOCKET.trim()) {
    return 'niri';
  }
  const desktopHints = [
    env.XDG_CURRENT_DESKTOP,
    env.XDG_SESSION_DESKTOP,
    env.DESKTOP_SESSION,
  ];
  for (const raw of desktopHints) {
    if (typeof raw === 'string' && /\bniri\b/i.test(raw)) {
      return 'niri';
    }
  }
  return '';
}

export function buildInjectionBundle(config, options = {}) {
  const sources = options.sources || loadBrowserSources(options.rootDir);
  const safeConfig = sanitizeConfig(config);
  const version = options.version || BUILD_VERSION;
  const bindingName = options.bindingName || BINDING_NAME;
  const wm =
    options.wm !== undefined
      ? String(options.wm || '').trim().toLowerCase()
      : detectWindowManager(options.env);

  const bootstrap = {
    version,
    codeHash: sources.codeHash,
    css: sources.css,
    config: safeConfig,
    defaultConfig: DEFAULT_CONFIG,
    bindingName,
    wm,
    updateState: options.updateState || null,
    assetOrigin: typeof options.assetOrigin === 'string' ? options.assetOrigin : '',
  };

  const expression = [
    '(function(__AGY_GUISE_BOOTSTRAP__) {',
    "  'use strict';",
    '  var __modules = Object.create(null);',
    sources.js,
    '  return __AGY_GUISE_BOOTSTRAP__.__result;',
    `})(${serializeBootstrapJson(bootstrap)});`,
  ].join('\n');

  return {
    version,
    codeHash: sources.codeHash,
    bindingName,
    config: safeConfig,
    expression,
  };
}
