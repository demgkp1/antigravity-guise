import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { safeRealpath, stripBom } from '../config/store.mjs';
import { serializeBootstrapJson } from './builder.mjs';

export const AD_ASTRA_VERSION = '1.3.2';

export const AD_ASTRA_PHASES = Object.freeze([
  'lunar',
  'starfield',
  'rhine',
  'stasis',
  'monochrome',
  'cathode',
]);

const AD_ASTRA_DENSITIES = Object.freeze(['compact', 'standard', 'spacious']);
const AD_ASTRA_HOME_STYLES = Object.freeze(['ad-astra', 'obsidian-prism']);
const AD_ASTRA_LOCALES = Object.freeze(['zh', 'en']);
const AD_ASTRA_UPDATE_CHANNELS = Object.freeze(['stable', 'beta']);

const DEFAULT_ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const AD_ASTRA_DENIED_PATH_RE =
  /^\/(?:viewer|preview|sandbox|stream|api|assets|static|files|devtools|__devtools__|node_modules)(?:\/|$)/i;

export const AD_ASTRA_PRELOAD_MARKERS = Object.freeze([
  'nativeStorage',
  'agent',
  'electronNative',
  'extensions',
  'electronUpdater',
  'dialog',
  'deepLink',
  'ide',
  'wsl',
  'nativeNotifications',
]);

export const AD_ASTRA_HUB_MIN_MARKERS = 3;

export const DEFAULT_AD_ASTRA_CONFIG = Object.freeze({
  schemaVersion: 1,
  revision: 1,
  updatedAt: '2026-12-04T00:00:00.000Z',
  enabled: true,
  preset: 'lunar',
  schedule: Object.freeze({
    enabled: false,
    dayPreset: 'lunar',
    nightPreset: 'starfield',
    dayStartHour: 7,
    nightStartHour: 19,
  }),
  motion: true,
  bootOnStart: true,
  sound: false,
  density: 'standard',
  homeStyle: 'ad-astra',
  constellation: true,
  lowPower: false,
  locale: 'zh',
  updateChannel: 'stable',
  telemetry: Object.freeze({
    unifyEnabled: true,
    pulseSpeed: true,
    pulseCache: true,
    pulseContext: true,
    pulseQuota: false,
    capsuleQuota: true,
    capsuleContext: false,
  }),
  typography: Object.freeze({
    latinFont: 'jetbrains-mono',
    cjkFont: 'noto-sans-sc',
    headingFont: 'saira',
    hudBespoke: true,
    ceremonialSerif: true,
  }),
  customEpigraphs: Object.freeze({}),
  pendingCommand: null,
});

export function getAdAstraHome() {
  const override = process.env.AD_ASTRA_HOME?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'ad-astra');
}

export function getAdAstraConfigPath(homeDir = getAdAstraHome()) {
  return path.join(homeDir || getAdAstraHome(), 'config.json');
}

export function getAdAstraStatePath(homeDir = getAdAstraHome()) {
  return path.join(homeDir || getAdAstraHome(), 'state.json');
}

export function getAdAstraDeployPath(homeDir = getAdAstraHome()) {
  return path.join(homeDir || getAdAstraHome(), 'deploy.json');
}

export function getAdAstraVendorDir(rootDir = DEFAULT_ROOT_DIR) {
  const resolvedRoot = path.resolve(rootDir || DEFAULT_ROOT_DIR);
  return path.join(resolvedRoot, 'vendor', 'ad-astra');
}

export function hasAdAstraArtifacts(rootDir = DEFAULT_ROOT_DIR) {
  const vendorDir = getAdAstraVendorDir(rootDir);
  try {
    const jsStat = fs.statSync(path.join(vendorDir, 'overlay.js'));
    const cssStat = fs.statSync(path.join(vendorDir, 'overlay.css'));
    return jsStat.isFile() && jsStat.size > 0 && cssStat.isFile() && cssStat.size > 0;
  } catch {
    return false;
  }
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = stripBom(fs.readFileSync(filePath, 'utf8'));
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath, payload) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`,
  );
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
}

function pickFromList(value, allowed, fallback) {
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (allowed.includes(trimmed)) return trimmed;
  }
  return fallback;
}

function pickHour(value, fallback) {
  return Number.isInteger(value) && value >= 0 && value <= 23 ? value : fallback;
}

function sanitizeEpigraphText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function sanitizeCustomEpigraphs(raw, base = {}) {
  const result = {};
  if (base && typeof base === 'object' && !Array.isArray(base)) {
    for (const phase of AD_ASTRA_PHASES) {
      const val = sanitizeEpigraphText(base[phase]);
      if (val) {
        result[phase] = val;
      }
    }
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const phase of AD_ASTRA_PHASES) {
      if (Object.prototype.hasOwnProperty.call(raw, phase)) {
        const val = sanitizeEpigraphText(raw[phase]);
        if (val) {
          result[phase] = val;
        } else {
          delete result[phase];
        }
      }
    }
  }
  return result;
}

const FORBIDDEN_PASSTHROUGH_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const KNOWN_TOP_LEVEL_KEYS = new Set([
  'schemaVersion',
  'revision',
  'updatedAt',
  'enabled',
  'preset',
  'schedule',
  'motion',
  'bootOnStart',
  'sound',
  'density',
  'homeStyle',
  'constellation',
  'lowPower',
  'locale',
  'updateChannel',
  'telemetry',
  'typography',
  'customEpigraphs',
  'pendingCommand',
]);

const KNOWN_SCHEDULE_KEYS = new Set([
  'enabled',
  'dayPreset',
  'nightPreset',
  'dayStartHour',
  'nightStartHour',
]);

const KNOWN_TELEMETRY_KEYS = new Set([
  'unifyEnabled',
  'pulseSpeed',
  'pulseCache',
  'pulseContext',
  'pulseQuota',
  'capsuleQuota',
  'capsuleContext',
]);

const KNOWN_TYPOGRAPHY_KEYS = new Set([
  'latinFont',
  'cjkFont',
  'headingFont',
  'hudBespoke',
  'ceremonialSerif',
  'customLatin',
  'customCjk',
]);

function cloneSafeValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => cloneSafeValue(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_PASSTHROUGH_KEYS.has(key) || value[key] === undefined) continue;
      out[key] = cloneSafeValue(value[key]);
    }
    return out;
  }
  return value;
}

function passthroughUnknownFields(target, source, knownKeys) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return target;
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_PASSTHROUGH_KEYS.has(key) || knownKeys.has(key)) continue;
    const val = source[key];
    if (val === undefined) continue;
    target[key] = cloneSafeValue(val);
  }
  return target;
}

export function sanitizeAdAstraConfig(raw, base = DEFAULT_AD_ASTRA_CONFIG) {
  const safeBase = base && typeof base === 'object' ? base : DEFAULT_AD_ASTRA_CONFIG;
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

  const baseSchedule = safeBase.schedule || DEFAULT_AD_ASTRA_CONFIG.schedule;
  const inputSchedule =
    input.schedule && typeof input.schedule === 'object' && !Array.isArray(input.schedule)
      ? input.schedule
      : {};

  const baseTelemetry = safeBase.telemetry || DEFAULT_AD_ASTRA_CONFIG.telemetry;
  const inputTelemetry =
    input.telemetry && typeof input.telemetry === 'object' && !Array.isArray(input.telemetry)
      ? input.telemetry
      : {};

  const baseTypography = safeBase.typography || DEFAULT_AD_ASTRA_CONFIG.typography;
  const inputTypography =
    input.typography && typeof input.typography === 'object' && !Array.isArray(input.typography)
      ? input.typography
      : {};

  const typography = {
    latinFont:
      typeof inputTypography.latinFont === 'string' && inputTypography.latinFont.trim()
        ? inputTypography.latinFont.trim()
        : baseTypography.latinFont || DEFAULT_AD_ASTRA_CONFIG.typography.latinFont,
    cjkFont:
      typeof inputTypography.cjkFont === 'string' && inputTypography.cjkFont.trim()
        ? inputTypography.cjkFont.trim()
        : baseTypography.cjkFont || DEFAULT_AD_ASTRA_CONFIG.typography.cjkFont,
    headingFont:
      typeof inputTypography.headingFont === 'string' && inputTypography.headingFont.trim()
        ? inputTypography.headingFont.trim()
        : baseTypography.headingFont || DEFAULT_AD_ASTRA_CONFIG.typography.headingFont,
    hudBespoke:
      typeof inputTypography.hudBespoke === 'boolean'
        ? inputTypography.hudBespoke
        : Boolean(baseTypography.hudBespoke ?? true),
    ceremonialSerif:
      typeof inputTypography.ceremonialSerif === 'boolean'
        ? inputTypography.ceremonialSerif
        : Boolean(baseTypography.ceremonialSerif ?? true),
  };

  const customLatin =
    typeof inputTypography.customLatin === 'string'
      ? inputTypography.customLatin.trim().slice(0, 180)
      : typeof baseTypography.customLatin === 'string'
        ? baseTypography.customLatin.trim().slice(0, 180)
        : undefined;
  const customCjk =
    typeof inputTypography.customCjk === 'string'
      ? inputTypography.customCjk.trim().slice(0, 180)
      : typeof baseTypography.customCjk === 'string'
        ? baseTypography.customCjk.trim().slice(0, 180)
        : undefined;
  if (customLatin) typography.customLatin = customLatin;
  if (customCjk) typography.customCjk = customCjk;
  passthroughUnknownFields(typography, baseTypography, KNOWN_TYPOGRAPHY_KEYS);
  passthroughUnknownFields(typography, inputTypography, KNOWN_TYPOGRAPHY_KEYS);

  const schedule = {
    enabled:
      typeof inputSchedule.enabled === 'boolean'
        ? inputSchedule.enabled
        : Boolean(baseSchedule.enabled),
    dayPreset: pickFromList(
      inputSchedule.dayPreset,
      AD_ASTRA_PHASES,
      pickFromList(baseSchedule.dayPreset, AD_ASTRA_PHASES, DEFAULT_AD_ASTRA_CONFIG.schedule.dayPreset),
    ),
    nightPreset: pickFromList(
      inputSchedule.nightPreset,
      AD_ASTRA_PHASES,
      pickFromList(baseSchedule.nightPreset, AD_ASTRA_PHASES, DEFAULT_AD_ASTRA_CONFIG.schedule.nightPreset),
    ),
    dayStartHour: pickHour(
      inputSchedule.dayStartHour,
      pickHour(baseSchedule.dayStartHour, DEFAULT_AD_ASTRA_CONFIG.schedule.dayStartHour),
    ),
    nightStartHour: pickHour(
      inputSchedule.nightStartHour,
      pickHour(baseSchedule.nightStartHour, DEFAULT_AD_ASTRA_CONFIG.schedule.nightStartHour),
    ),
  };
  passthroughUnknownFields(schedule, baseSchedule, KNOWN_SCHEDULE_KEYS);
  passthroughUnknownFields(schedule, inputSchedule, KNOWN_SCHEDULE_KEYS);

  const telemetry = {
    unifyEnabled:
      typeof inputTelemetry.unifyEnabled === 'boolean'
        ? inputTelemetry.unifyEnabled
        : Boolean(baseTelemetry.unifyEnabled ?? DEFAULT_AD_ASTRA_CONFIG.telemetry.unifyEnabled),
    pulseSpeed:
      typeof inputTelemetry.pulseSpeed === 'boolean'
        ? inputTelemetry.pulseSpeed
        : Boolean(baseTelemetry.pulseSpeed ?? DEFAULT_AD_ASTRA_CONFIG.telemetry.pulseSpeed),
    pulseCache:
      typeof inputTelemetry.pulseCache === 'boolean'
        ? inputTelemetry.pulseCache
        : Boolean(baseTelemetry.pulseCache ?? DEFAULT_AD_ASTRA_CONFIG.telemetry.pulseCache),
    pulseContext:
      typeof inputTelemetry.pulseContext === 'boolean'
        ? inputTelemetry.pulseContext
        : Boolean(baseTelemetry.pulseContext ?? DEFAULT_AD_ASTRA_CONFIG.telemetry.pulseContext),
    pulseQuota:
      typeof inputTelemetry.pulseQuota === 'boolean'
        ? inputTelemetry.pulseQuota
        : Boolean(baseTelemetry.pulseQuota ?? DEFAULT_AD_ASTRA_CONFIG.telemetry.pulseQuota),
    capsuleQuota:
      typeof inputTelemetry.capsuleQuota === 'boolean'
        ? inputTelemetry.capsuleQuota
        : Boolean(baseTelemetry.capsuleQuota ?? DEFAULT_AD_ASTRA_CONFIG.telemetry.capsuleQuota),
    capsuleContext:
      typeof inputTelemetry.capsuleContext === 'boolean'
        ? inputTelemetry.capsuleContext
        : Boolean(baseTelemetry.capsuleContext ?? DEFAULT_AD_ASTRA_CONFIG.telemetry.capsuleContext),
  };
  passthroughUnknownFields(telemetry, baseTelemetry, KNOWN_TELEMETRY_KEYS);
  passthroughUnknownFields(telemetry, inputTelemetry, KNOWN_TELEMETRY_KEYS);

  const result = {
    schemaVersion:
      typeof input.schemaVersion === 'number' && Number.isFinite(input.schemaVersion) && input.schemaVersion >= 1
        ? Math.floor(input.schemaVersion)
        : typeof safeBase.schemaVersion === 'number' && safeBase.schemaVersion >= 1
          ? Math.floor(safeBase.schemaVersion)
          : DEFAULT_AD_ASTRA_CONFIG.schemaVersion,
    revision:
      typeof input.revision === 'number' && Number.isFinite(input.revision) && input.revision >= 1
        ? Math.floor(input.revision)
        : typeof safeBase.revision === 'number' && safeBase.revision >= 1
          ? Math.floor(safeBase.revision)
          : DEFAULT_AD_ASTRA_CONFIG.revision,
    updatedAt:
      typeof input.updatedAt === 'string' && input.updatedAt.trim()
        ? input.updatedAt
        : safeBase.updatedAt || DEFAULT_AD_ASTRA_CONFIG.updatedAt,
    enabled:
      typeof input.enabled === 'boolean'
        ? input.enabled
        : typeof safeBase.enabled === 'boolean'
          ? safeBase.enabled
          : DEFAULT_AD_ASTRA_CONFIG.enabled,
    preset: pickFromList(
      input.preset,
      AD_ASTRA_PHASES,
      pickFromList(safeBase.preset, AD_ASTRA_PHASES, DEFAULT_AD_ASTRA_CONFIG.preset),
    ),
    schedule,
    motion:
      typeof input.motion === 'boolean'
        ? input.motion
        : typeof safeBase.motion === 'boolean'
          ? safeBase.motion
          : DEFAULT_AD_ASTRA_CONFIG.motion,
    bootOnStart:
      typeof input.bootOnStart === 'boolean'
        ? input.bootOnStart
        : typeof safeBase.bootOnStart === 'boolean'
          ? safeBase.bootOnStart
          : DEFAULT_AD_ASTRA_CONFIG.bootOnStart,
    sound:
      typeof input.sound === 'boolean'
        ? input.sound
        : typeof safeBase.sound === 'boolean'
          ? safeBase.sound
          : DEFAULT_AD_ASTRA_CONFIG.sound,
    density: pickFromList(
      input.density,
      AD_ASTRA_DENSITIES,
      pickFromList(safeBase.density, AD_ASTRA_DENSITIES, DEFAULT_AD_ASTRA_CONFIG.density),
    ),
    homeStyle: pickFromList(
      input.homeStyle,
      AD_ASTRA_HOME_STYLES,
      pickFromList(safeBase.homeStyle, AD_ASTRA_HOME_STYLES, DEFAULT_AD_ASTRA_CONFIG.homeStyle),
    ),
    constellation:
      typeof input.constellation === 'boolean'
        ? input.constellation
        : typeof safeBase.constellation === 'boolean'
          ? safeBase.constellation
          : DEFAULT_AD_ASTRA_CONFIG.constellation,
    lowPower:
      typeof input.lowPower === 'boolean'
        ? input.lowPower
        : typeof safeBase.lowPower === 'boolean'
          ? safeBase.lowPower
          : DEFAULT_AD_ASTRA_CONFIG.lowPower,
    locale: pickFromList(
      input.locale,
      AD_ASTRA_LOCALES,
      pickFromList(safeBase.locale, AD_ASTRA_LOCALES, DEFAULT_AD_ASTRA_CONFIG.locale),
    ),
    updateChannel: pickFromList(
      input.updateChannel,
      AD_ASTRA_UPDATE_CHANNELS,
      pickFromList(safeBase.updateChannel, AD_ASTRA_UPDATE_CHANNELS, DEFAULT_AD_ASTRA_CONFIG.updateChannel),
    ),
    telemetry,
    typography,
    customEpigraphs: sanitizeCustomEpigraphs(input.customEpigraphs, safeBase.customEpigraphs),
    pendingCommand:
      input.pendingCommand && typeof input.pendingCommand === 'object' && !Array.isArray(input.pendingCommand)
        ? cloneSafeValue(input.pendingCommand)
        : null,
  };

  passthroughUnknownFields(result, safeBase, KNOWN_TOP_LEVEL_KEYS);
  passthroughUnknownFields(result, input, KNOWN_TOP_LEVEL_KEYS);

  return result;
}

export function readAdAstraConfig(configPath = getAdAstraConfigPath()) {
  const parsed = readJsonSafe(configPath);
  if (!parsed) {
    return sanitizeAdAstraConfig(DEFAULT_AD_ASTRA_CONFIG, DEFAULT_AD_ASTRA_CONFIG);
  }
  return sanitizeAdAstraConfig(parsed, DEFAULT_AD_ASTRA_CONFIG);
}

export function writeAdAstraConfig(patch, configPath = getAdAstraConfigPath()) {
  const current = readAdAstraConfig(configPath);
  const inputPatch =
    patch && typeof patch === 'object' && !Array.isArray(patch) ? cloneSafeValue(patch) : {};
  const next = sanitizeAdAstraConfig(
    {
      ...inputPatch,
      revision: current.revision + 1,
      updatedAt: new Date().toISOString(),
    },
    current,
  );
  writeJsonAtomic(configPath, next);
  return next;
}

export function readAdAstraRuntimeState(homeDir = getAdAstraHome()) {
  const resolvedHome = homeDir || getAdAstraHome();
  const statePath = getAdAstraStatePath(resolvedHome);
  const deployPath = getAdAstraDeployPath(resolvedHome);
  return {
    state: readJsonSafe(statePath),
    deploy: readJsonSafe(deployPath),
    statePath,
    deployPath,
  };
}

export function writeAdAstraRuntimeState(
  { active = false, connectedTargets = 0, syncedAt = new Date().toISOString(), daemonPid = null, rootDir } = {},
  homeDir = getAdAstraHome(),
) {
  const resolvedHome = homeDir || getAdAstraHome();
  const statePath = getAdAstraStatePath(resolvedHome);
  const deployPath = getAdAstraDeployPath(resolvedHome);
  const timestamp = typeof syncedAt === 'string' && syncedAt ? syncedAt : new Date().toISOString();
  const targetsCount = Number.isFinite(connectedTargets) ? Math.max(0, Math.floor(connectedTargets)) : 0;
  const normalizedPid = Number.isInteger(daemonPid) && daemonPid > 0 ? daemonPid : null;

  const statePayload = {
    mode: 'cdp-guise',
    managedBy: 'agy-guise',
    version: AD_ASTRA_VERSION,
    active: Boolean(active),
    connectedTargets: targetsCount,
    syncedAt: timestamp,
    updatedAt: timestamp,
    updated_at: timestamp,
    daemonPid: normalizedPid,
  };

  const deployPayload = {
    schemaVersion: 1,
    mode: 'cdp-guise',
    managedBy: 'agy-guise',
    version: AD_ASTRA_VERSION,
    active: Boolean(active),
    connectedTargets: targetsCount,
    syncedAt: timestamp,
    updatedAt: timestamp,
    daemonPid: normalizedPid,
    overlayDistDir: getAdAstraVendorDir(rootDir),
    source: 'agy-guise-cdp',
  };

  writeJsonAtomic(statePath, statePayload);
  writeJsonAtomic(deployPath, deployPayload);

  return {
    state: statePayload,
    deploy: deployPayload,
    statePath,
    deployPath,
  };
}

/** @type {Map<string, { css: string, js: string, cssHash: string, codeHash: string, cssMtimeMs: number, jsMtimeMs: number, cssSize: number, jsSize: number }>} */
const artifactCache = new Map();

function loadAdAstraArtifacts(rootDir = DEFAULT_ROOT_DIR) {
  const vendorDir = getAdAstraVendorDir(rootDir);
  const cssPath = path.join(vendorDir, 'overlay.css');
  const jsPath = path.join(vendorDir, 'overlay.js');

  const cssStat = fs.statSync(cssPath);
  const jsStat = fs.statSync(jsPath);
  if (!cssStat.isFile() || cssStat.size === 0 || !jsStat.isFile() || jsStat.size === 0) {
    throw new Error(`Ad Astra overlay artifacts are empty or missing in ${vendorDir}`);
  }

  const cached = artifactCache.get(vendorDir);
  if (
    cached &&
    cached.cssMtimeMs === cssStat.mtimeMs &&
    cached.jsMtimeMs === jsStat.mtimeMs &&
    cached.cssSize === cssStat.size &&
    cached.jsSize === jsStat.size
  ) {
    return cached;
  }

  const css = stripBom(fs.readFileSync(cssPath, 'utf8'));
  const js = stripBom(fs.readFileSync(jsPath, 'utf8'));
  const cssHash = crypto
    .createHash('sha256')
    .update(css, 'utf8')
    .digest('hex')
    .slice(0, 12);
  const codeHash = crypto
    .createHash('sha256')
    .update(css, 'utf8')
    .update('\n/*---AD-ASTRA-JS---*/\n', 'utf8')
    .update(js, 'utf8')
    .digest('hex')
    .slice(0, 12);

  const entry = {
    css,
    js,
    cssHash,
    codeHash,
    cssMtimeMs: cssStat.mtimeMs,
    jsMtimeMs: jsStat.mtimeMs,
    cssSize: cssStat.size,
    jsSize: jsStat.size,
  };
  artifactCache.set(vendorDir, entry);
  return entry;
}

export const AD_ASTRA_TEARDOWN_EXPRESSION = `(function() {
  try {
    if (typeof window === 'undefined') {
      return { removed: true };
    }

    try {
      if (
        typeof window.__AD_ASTRA_PENDING_BOOT__ === 'function' &&
        typeof document !== 'undefined' &&
        typeof document.removeEventListener === 'function'
      ) {
        document.removeEventListener('DOMContentLoaded', window.__AD_ASTRA_PENDING_BOOT__);
      }
    } catch (_) {}

    try {
      window.__AD_ASTRA__?.disable?.();
    } catch (_) {}

    try {
      window.__AD_ASTRA_DISPOSE__?.();
    } catch (_) {}

    try {
      window.__AD_ASTRA_STYLE_OBSERVER__?.disconnect?.();
    } catch (_) {}

    if (typeof document !== 'undefined') {
      try {
        var loaderStyle = document.getElementById('adastra-runtime-loader-style');
        if (loaderStyle && loaderStyle.parentNode) {
          loaderStyle.parentNode.removeChild(loaderStyle);
        }
      } catch (_) {}

      var cleanNode = function(el) {
        if (!el) return;
        if (el.attributes) {
          var attrs = [];
          for (var i = 0; i < el.attributes.length; i += 1) {
            var attrName = el.attributes[i] && el.attributes[i].name;
            if (
              attrName &&
              (attrName.indexOf('data-astra-') === 0 || attrName.indexOf('adastra-') === 0)
            ) {
              attrs.push(attrName);
            }
          }
          for (var j = 0; j < attrs.length; j += 1) {
            try { el.removeAttribute(attrs[j]); } catch (_) {}
          }
        }
        if (el.classList) {
          var classes = [];
          for (var k = 0; k < el.classList.length; k += 1) {
            var cls = el.classList[k];
            if (cls && cls.indexOf('adastra-') === 0) {
              classes.push(cls);
            }
          }
          for (var m = 0; m < classes.length; m += 1) {
            try { el.classList.remove(classes[m]); } catch (_) {}
          }
        }
      };

      cleanNode(document.documentElement);
      cleanNode(document.body);

      if (document.documentElement && document.documentElement.style) {
        var rootStyle = document.documentElement.style;
        var props = [];
        for (var p = 0; p < rootStyle.length; p += 1) {
          var prop = rootStyle[p];
          if (prop && prop.indexOf('--astra-') === 0) {
            props.push(prop);
          }
        }
        for (var q = 0; q < props.length; q += 1) {
          try { rootStyle.removeProperty(props[q]); } catch (_) {}
        }
      }
    }

    var keysToClear = [
      '__AD_ASTRA__',
      '__AD_ASTRA_BOOTSTRAP__',
      '__AD_ASTRA_DISPOSE__',
      '__AD_ASTRA_ERRORS__',
      '__AD_ASTRA_MANDATORY_UPDATE__',
      '__AD_ASTRA_PENDING_BOOT__',
      '__AD_ASTRA_STYLE_OBSERVER__',
      '__ASTRA_ENGINE__'
    ];
    try {
      var ownKeys = Object.keys(window);
      for (var r = 0; r < ownKeys.length; r += 1) {
        if (ownKeys[r].indexOf('__AD_ASTRA') === 0 && keysToClear.indexOf(ownKeys[r]) === -1) {
          keysToClear.push(ownKeys[r]);
        }
      }
    } catch (_) {}

    for (var s = 0; s < keysToClear.length; s += 1) {
      var key = keysToClear[s];
      if (key in window) {
        try {
          delete window[key];
        } catch (_) {
          window[key] = undefined;
        }
      }
    }

    return { removed: true };
  } catch (err) {
    return { removed: false, error: String(err && err.message ? err.message : err) };
  }
})();`;

export function buildAdAstraInjectionBundle(astraConfig, meta = {}) {
  const safeMeta = meta && typeof meta === 'object' ? meta : {};
  const {
    rootDir,
    isNewDocument = false,
    skipPreloadCheck = false,
    ...extraMeta
  } = safeMeta;
  const artifacts = loadAdAstraArtifacts(rootDir);
  const safeConfig = sanitizeAdAstraConfig(astraConfig || DEFAULT_AD_ASTRA_CONFIG, DEFAULT_AD_ASTRA_CONFIG);

  const bootstrapPayload = {
    config: safeConfig,
    deployMeta: {
      version: AD_ASTRA_VERSION,
      source: 'cdp-guise',
      managedBy: 'agy-guise',
      codeHash: artifacts.codeHash,
      injectedAt: new Date().toISOString(),
      ...extraMeta,
    },
  };

  const cssJson = serializeBootstrapJson(artifacts.css);
  const cssHashJson = serializeBootstrapJson(artifacts.cssHash);
  const bootstrapJson = serializeBootstrapJson(bootstrapPayload);
  const codeHashJson = serializeBootstrapJson(artifacts.codeHash);
  const preloadMarkersJson = serializeBootstrapJson(AD_ASTRA_PRELOAD_MARKERS);
  const versionJson = serializeBootstrapJson(AD_ASTRA_VERSION);
  const deniedPathPattern = `new RegExp(${serializeBootstrapJson(AD_ASTRA_DENIED_PATH_RE.source)}, 'i')`;

  const code = [
    '(function() {',
    "  'use strict';",
    "  if (typeof window === 'undefined' || window.self !== window.top || (typeof window.parent !== 'undefined' && window.parent !== window)) {",
    "    return { status: 'skipped-non-top' };",
    '  }',
    `  var DENIED_PATH_RE = ${deniedPathPattern};`,
    "  var pathname = (typeof location !== 'undefined' && location && typeof location.pathname === 'string')",
    '    ? location.pathname',
    "    : (window.location && typeof window.location.pathname === 'string' ? window.location.pathname : '');",
    '  if (pathname && DENIED_PATH_RE.test(pathname)) {',
    "    return { status: 'skipped-non-host', reason: 'denied-path' };",
    '  }',
    `  var SKIP_PRELOAD_CHECK = ${skipPreloadCheck ? 'true' : 'false'};`,
    '  if (!SKIP_PRELOAD_CHECK && !window.__AD_ASTRA_SKIP_PRELOAD_CHECK__) {',
    `    var PRELOAD_MARKERS = ${preloadMarkersJson};`,
    '    var foundMarkers = 0;',
    '    for (var mi = 0; mi < PRELOAD_MARKERS.length; mi += 1) {',
    "      if (typeof window[PRELOAD_MARKERS[mi]] !== 'undefined') foundMarkers += 1;",
    '    }',
    `    if (foundMarkers < ${AD_ASTRA_HUB_MIN_MARKERS}) {`,
    "      return { status: 'skipped-non-host', reason: 'no-preload-marker', markers: foundMarkers };",
    '    }',
    '  }',
    "  var STYLE_ID = 'adastra-runtime-loader-style';",
    `  var IS_NEW_DOCUMENT = ${isNewDocument ? 'true' : 'false'};`,
    `  var cssText = ${cssJson};`,
    `  var cssHash = ${cssHashJson};`,
    '  var ensureStyle = function() {',
    "    if (typeof document === 'undefined' || !document.head) return null;",
    '    var head = document.head;',
    '    var styleEl = document.getElementById(STYLE_ID);',
    '    if (!styleEl) {',
    "      styleEl = document.createElement('style');",
    '      styleEl.id = STYLE_ID;',
    "      styleEl.setAttribute('data-astra-style', 'runtime-loader');",
    '      if (styleEl.dataset) {',
    '        styleEl.dataset.cssHash = cssHash;',
    "      } else if (typeof styleEl.setAttribute === 'function') {",
    "        styleEl.setAttribute('data-css-hash', cssHash);",
    '      }',
    '      styleEl.textContent = cssText;',
    "      var hostOverride = typeof head.querySelector === 'function' ? head.querySelector('#adastra-host-override') : null;",
    '      if (hostOverride) {',
    '        head.insertBefore(styleEl, hostOverride);',
    '      } else {',
    '        head.appendChild(styleEl);',
    '      }',
    '    } else {',
    '      var currentHash = styleEl.dataset',
    '        ? styleEl.dataset.cssHash',
    "        : (typeof styleEl.getAttribute === 'function' ? styleEl.getAttribute('data-css-hash') : undefined);",
    '      if (currentHash !== cssHash) {',
    '        styleEl.textContent = cssText;',
    '        if (styleEl.dataset) {',
    '          styleEl.dataset.cssHash = cssHash;',
    "        } else if (typeof styleEl.setAttribute === 'function') {",
    "          styleEl.setAttribute('data-css-hash', cssHash);",
    '        }',
    '      }',
    '    }',
    '    return styleEl;',
    '  };',
    '  var mountAdAstra = function() {',
    "    if (typeof document === 'undefined' || !document.head) {",
    "      return { status: 'defer', reason: 'no-head' };",
    '    }',
    '    try {',
    "      if (typeof window.__AD_ASTRA_PENDING_BOOT__ === 'function' && typeof document.removeEventListener === 'function') {",
    "        document.removeEventListener('DOMContentLoaded', window.__AD_ASTRA_PENDING_BOOT__);",
    '      }',
    '      try { delete window.__AD_ASTRA_PENDING_BOOT__; } catch (_) { window.__AD_ASTRA_PENDING_BOOT__ = undefined; }',
    '    } catch (_) {}',
    '    try {',
    '      var pb = window.__agyGuisePendingBoot;',
    '      if (pb) {',
    "        if (pb.onReady && typeof document.removeEventListener === 'function') {",
    "          try { document.removeEventListener('DOMContentLoaded', pb.onReady); } catch (_) {}",
    '        }',
    "        if (pb.observer && typeof pb.observer.disconnect === 'function') {",
    '          try { pb.observer.disconnect(); } catch (_) {}',
    '        }',
    '        if (pb.intervalId) { try { clearInterval(pb.intervalId); } catch (_) {} }',
    '        if (pb.timeoutId) { try { clearTimeout(pb.timeoutId); } catch (_) {} }',
    '        try { delete window.__agyGuisePendingBoot; } catch (_) { window.__agyGuisePendingBoot = undefined; }',
    '      }',
    '    } catch (_) {}',
    '    try {',
    '      window.__agyGuise?.destroy?.();',
    '    } catch (_) {}',
    '    try {',
    '      delete window.__agyGuise;',
    '    } catch (_) {',
    '      window.__agyGuise = undefined;',
    '    }',
    '    ensureStyle();',
    `    window.__AD_ASTRA_BOOTSTRAP__ = ${bootstrapJson};`,
    '    try {',
    artifacts.js,
    '    } catch (err) {',
    "      return { status: 'error', engine: 'ad-astra', error: String(err && err.message ? err.message : err) };",
    '    }',
    `    return { status: 'injected', engine: 'ad-astra', codeHash: ${codeHashJson}, version: ${versionJson} };`,
    '  };',
    "  if (typeof document === 'undefined' || !document.head || document.readyState === 'loading') {",
    '    if (IS_NEW_DOCUMENT) {',
    "      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {",
    '        var onReady = function() {',
    "          try { document.removeEventListener('DOMContentLoaded', onReady); } catch (_) {}",
    '          if (window.__AD_ASTRA_PENDING_BOOT__ === onReady) {',
    '            try { delete window.__AD_ASTRA_PENDING_BOOT__; } catch (_) { window.__AD_ASTRA_PENDING_BOOT__ = undefined; }',
    '          }',
    "          var currentPath = (typeof location !== 'undefined' && location && typeof location.pathname === 'string')",
    '            ? location.pathname',
    "            : (window.location && typeof window.location.pathname === 'string' ? window.location.pathname : '');",
    '          if (currentPath && DENIED_PATH_RE.test(currentPath)) return;',
    '          if (window.__AD_ASTRA__ && document.getElementById(STYLE_ID)) return;',
    '          mountAdAstra();',
    '        };',
    "        if (typeof window.__AD_ASTRA_PENDING_BOOT__ === 'function') {",
    "          try { document.removeEventListener('DOMContentLoaded', window.__AD_ASTRA_PENDING_BOOT__); } catch (_) {}",
    '        }',
    '        window.__AD_ASTRA_PENDING_BOOT__ = onReady;',
    "        document.addEventListener('DOMContentLoaded', onReady, { once: true });",
    '      }',
    "      return { status: 'defer', reason: 'waiting-dom-ready' };",
    '    }',
    "    return { status: 'defer', reason: (typeof document === 'undefined' || !document.head) ? 'no-head' : 'loading' };",
    '  }',
    '  return mountAdAstra();',
    '})();',
  ].join('\n');

  return {
    code,
    codeHash: artifacts.codeHash,
    cssHash: artifacts.cssHash,
  };
}

export function watchAdAstraConfig(onChange, configPath = getAdAstraConfigPath()) {
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true });
  const realDir = safeRealpath(dir);
  const fileName = path.basename(configPath).toLowerCase();

  let timer = null;
  let closed = false;
  let lastSerialized = JSON.stringify(readAdAstraConfig(configPath));

  const trigger = () => {
    if (closed) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      if (closed) return;
      const next = readAdAstraConfig(configPath);
      const serialized = JSON.stringify(next);
      if (serialized !== lastSerialized) {
        lastSerialized = serialized;
        try {
          onChange(next);
        } catch {}
      }
    }, 80);
  };

  let watcher = null;
  try {
    watcher = fs.watch(realDir, { persistent: false }, (_eventType, changed) => {
      if (!changed || String(changed).toLowerCase() === fileName) {
        trigger();
      }
    });
    watcher.on('error', () => {});
  } catch {
    watcher = null;
  }

  const poll = setInterval(trigger, 3000);
  if (typeof poll.unref === 'function') poll.unref();

  return {
    close() {
      closed = true;
      if (timer) clearTimeout(timer);
      clearInterval(poll);
      try {
        watcher?.close();
      } catch {}
    },
  };
}
