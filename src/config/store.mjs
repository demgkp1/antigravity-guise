import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const APP_NAME = 'agy-guise';

export const MASCOT_SPECIES_ORDER = Object.freeze(['c', 'k', 'd', 'w']);

export const HABITAT_MODES = Object.freeze([
  'auto',
  'off',
  'lamp',
  'lantern',
  'candle',
  'campfire',
  'crystal',
  'starjar',
  'cactus',
  'hourglass',
  'coffee',
  'books',
  'vinyl',
]);

export const CONFIG_ENUMS = Object.freeze({
  theme: Object.freeze([
    'obsidian',
    'warm',
    'light',
    'midnight',
    'forest',
    'paper',
    'washi',
    'washi-light',
    'eclipse',
    'eclipse-light',
    'impasto',
    'starvault',
    'astra',
    'astra-light',
  ]),
  accent: Object.freeze(['cobalt', 'iris', 'amber', 'mono']),
  corners: Object.freeze(['sharp', 'balanced', 'soft']),
  fontFamily: Object.freeze(['default', 'system', 'serif', 'mono']),
  readingWidth: Object.freeze(['full', 'comfortable', 'focused']),
  bubbleStyle: Object.freeze(['glass', 'prism', 'aura']),
  surfaceBlur: Object.freeze(['off', 'light', 'standard', 'rich']),
  auraTone: Object.freeze(['follow', 'prism', 'warm', 'cobalt', 'iris', 'amber', 'neon', 'mono']),
  auraScope: Object.freeze(['all', 'home', 'chat']),
  auraSpeed: Object.freeze(['calm', 'normal', 'lively']),
  chatRipple: Object.freeze(['off', 'subtle', 'medium', 'full']),
  rippleStyle: Object.freeze(['ripple', 'stardust', 'rain', 'constellation']),
  rippleScope: Object.freeze(['all', 'home', 'chat']),
  rippleCharset: Object.freeze(['alnum', 'kana', 'matrix', 'dots']),
  rippleDensity: Object.freeze(['sparse', 'normal', 'dense']),
  rippleSpeed: Object.freeze(['calm', 'normal', 'lively']),
  reducedMotion: Object.freeze(['system', 'on', 'off']),
  mascot: Object.freeze(['off', 'crab', 'minis', 'quad', 'quad-minis', 'gemini']),
  mascotHabitat: HABITAT_MODES,
  bgMode: Object.freeze(['none', 'shader', 'wallpaper']),
  bgShader: Object.freeze(['washi', 'eclipse', 'impasto', 'starvault', 'astra']),
  bgShaderSpeed: Object.freeze(['calm', 'normal', 'vivid']),
  bgShaderQuality: Object.freeze(['low', 'balanced', 'high']),
  bgTone: Object.freeze(['auto', 'dark', 'light']),
  engineMode: Object.freeze(['guise', 'ad-astra']),
});

export const CONFIG_RANGES = Object.freeze({
  chatFontScale: Object.freeze({ min: 90, max: 120, default: 100 }),
  auraBrightness: Object.freeze({ min: 0, max: 100, default: 65 }),
  auraHeight: Object.freeze({ min: 16, max: 48, default: 32 }),
  bgOpacity: Object.freeze({ min: 10, max: 95, default: 55 }),
  bgBlur: Object.freeze({ min: 0, max: 24, default: 4 }),
  bgTintStrength: Object.freeze({ min: 0, max: 100, default: 75 }),
});

/**
 * Clean flat config schema for AGY Guise.
 * No nested dual-gate deadlocks: every feature has a single source of truth.
 */
export const DEFAULT_CONFIG = Object.freeze({
  theme: 'obsidian',
  accent: 'cobalt',
  customAccent: '',
  corners: 'balanced',
  fontFamily: 'default',
  chatFontScale: 100,
  readingWidth: 'full',
  bubbleStyle: 'prism',
  surfaceBlur: 'standard',
  prismRim: true,
  bottomAura: true,
  auraBrightness: 65,
  auraHeight: 32,
  auraTone: 'follow',
  auraScope: 'all',
  auraSpeed: 'normal',
  chatRipple: 'subtle',
  rippleStyle: 'ripple',
  rippleScope: 'all',
  rippleCharset: 'alnum',
  rippleDensity: 'normal',
  rippleSpeed: 'normal',
  rippleInteractiveOnly: false,
  ripplePointer: true,
  streamFeather: true,
  reducedMotion: 'system',
  mascot: 'quad-minis',
  mascotHabitat: 'auto',
  pulseSkin: true,
  pulseCompact: false,
  bgMode: 'none',
  bgShader: 'eclipse',
  bgShaderSpeed: 'normal',
  bgShaderQuality: 'balanced',
  bgWallpaperId: '',
  bgOpacity: 55,
  bgBlur: 4,
  bgAutoPalette: true,
  bgTintStrength: 75,
  bgTone: 'auto',
  bgPalette: null,
  engineMode: 'guise',
  adAstraKeepMascot: false,
});

export function getDefaultConfigDir() {
  if (process.env.AGY_GUISE_CONFIG_DIR && process.env.AGY_GUISE_CONFIG_DIR.trim()) {
    return path.resolve(process.env.AGY_GUISE_CONFIG_DIR.trim());
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'sidecar_data', APP_NAME);
}

export function getConfigPath(configDir) {
  return path.join(configDir || getDefaultConfigDir(), 'config.json');
}

export function stripBom(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/^\uFEFF/, '');
}

const CUSTOM_MASCOT_RE = /^r:(?:([ckdw][0-4](?:,[ckdw][0-4])*)?(\+m)?)$/;

export function normalizeMascotValue(raw, fallback = DEFAULT_CONFIG.mascot) {
  if (raw === false) return 'off';
  if (typeof raw !== 'string') return fallback;
  const s = raw.trim().toLowerCase();
  if (!s) return fallback;
  if (s === 'off' || s === 'false' || s === 'none') return 'off';
  if (s === 'crab' || s === 'dual') return 'crab';
  if (s === 'minis') return 'minis';
  if (s === 'quad') return 'quad';
  if (s === 'quad-minis') return 'quad-minis';
  if (s === 'gemini') return 'gemini';

  const m = CUSTOM_MASCOT_RE.exec(s);
  if (!m) return fallback;

  const counts = { c: 0, k: 0, d: 0, w: 0 };
  let rawTotal = 0;
  if (m[1]) {
    const parts = m[1].split(',');
    const seen = new Set();
    for (const part of parts) {
      const sp = part[0];
      const n = Number(part.slice(1));
      if (!MASCOT_SPECIES_ORDER.includes(sp) || seen.has(sp) || !Number.isInteger(n) || n < 0 || n > 4) {
        return fallback;
      }
      seen.add(sp);
      rawTotal += n;
      counts[sp] = n > 0 ? 1 : 0;
    }
  }
  if (rawTotal > 6) return fallback;

  const minis = Boolean(m[2]);
  const total = counts.c + counts.k + counts.d + counts.w;
  if (total === 0 && !minis) return 'off';
  if (counts.c === 1 && counts.k === 1 && counts.d === 0 && counts.w === 0) {
    return minis ? 'minis' : 'crab';
  }
  if (counts.c === 1 && counts.k === 1 && counts.d === 1 && counts.w === 1) {
    return minis ? 'quad-minis' : 'quad';
  }

  const slotStr = MASCOT_SPECIES_ORDER
    .filter((sp) => counts[sp] > 0)
    .map((sp) => `${sp}${counts[sp]}`)
    .join(',');
  return `r:${slotStr}${minis ? '+m' : ''}`;
}

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function normalizeCustomAccent(val, fallback = '') {
  if (val === null) return '';
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  const lower = trimmed.toLowerCase();
  if (lower === '' || lower === 'off' || lower === 'none') return '';
  const match = HEX_COLOR_RE.exec(trimmed);
  if (!match) return fallback;
  const hex = match[1];
  if (hex.length === 3) {
    return `#${(hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]).toUpperCase()}`;
  }
  return `#${hex.toUpperCase()}`;
}

const WALLPAPER_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export function normalizeWallpaperId(val, fallback = '') {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (trimmed === '') return '';
  return WALLPAPER_ID_RE.test(trimmed) ? trimmed : fallback;
}

export function sanitizeBgPalette(raw, fallback = null) {
  if (raw === null) return null;
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase();
    if (lower === '' || lower === 'none' || lower === 'clear') return null;
    return fallback;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const mode = typeof raw.mode === 'string' ? raw.mode.trim().toLowerCase() : '';
  if (mode !== 'dark' && mode !== 'light') {
    return fallback;
  }
  const primary = normalizeCustomAccent(raw.primary, '');
  const secondary = normalizeCustomAccent(raw.secondary, '');
  const surface = normalizeCustomAccent(raw.surface, '');
  const c1 = normalizeCustomAccent(raw.c1, '');
  const c2 = normalizeCustomAccent(raw.c2, '');
  const c3 = normalizeCustomAccent(raw.c3, '');
  const c4 = normalizeCustomAccent(raw.c4, '');
  if (!primary || !secondary || !surface || !c1 || !c2 || !c3 || !c4) {
    return fallback;
  }
  return { mode, primary, secondary, surface, c1, c2, c3, c4 };
}

function pickEnum(value, allowed, fallback) {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (allowed.includes(normalized)) return normalized;
  }
  return fallback;
}

function pickBool(value, fallback) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === 'on' || normalized === '1') return true;
    if (normalized === 'false' || normalized === 'off' || normalized === '0') return false;
  }
  return fallback;
}

function pickInt(value, range, fallback) {
  const num = typeof value === 'number'
    ? value
    : (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(range.min, Math.min(range.max, Math.round(num)));
}

export function sanitizeConfig(raw, base = DEFAULT_CONFIG) {
  const rawBase = { ...DEFAULT_CONFIG, ...(base && typeof base === 'object' ? base : {}) };
  const safeBase = {
    ...rawBase,
    theme: pickEnum(rawBase.theme, CONFIG_ENUMS.theme, DEFAULT_CONFIG.theme),
    bgShader: pickEnum(rawBase.bgShader, CONFIG_ENUMS.bgShader, DEFAULT_CONFIG.bgShader),
    engineMode: pickEnum(rawBase.engineMode, CONFIG_ENUMS.engineMode, DEFAULT_CONFIG.engineMode),
  };
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

  return {
    theme: pickEnum(input.theme, CONFIG_ENUMS.theme, safeBase.theme),
    accent: pickEnum(input.accent, CONFIG_ENUMS.accent, safeBase.accent),
    customAccent: normalizeCustomAccent(input.customAccent, safeBase.customAccent),
    corners: pickEnum(input.corners, CONFIG_ENUMS.corners, safeBase.corners),
    fontFamily: pickEnum(input.fontFamily, CONFIG_ENUMS.fontFamily, safeBase.fontFamily),
    chatFontScale: pickInt(input.chatFontScale, CONFIG_RANGES.chatFontScale, safeBase.chatFontScale),
    readingWidth: pickEnum(input.readingWidth, CONFIG_ENUMS.readingWidth, safeBase.readingWidth),
    bubbleStyle: pickEnum(input.bubbleStyle, CONFIG_ENUMS.bubbleStyle, safeBase.bubbleStyle),
    surfaceBlur: pickEnum(input.surfaceBlur, CONFIG_ENUMS.surfaceBlur, safeBase.surfaceBlur),
    prismRim: pickBool(input.prismRim, safeBase.prismRim),
    bottomAura: pickBool(input.bottomAura, safeBase.bottomAura),
    auraBrightness: pickInt(input.auraBrightness, CONFIG_RANGES.auraBrightness, safeBase.auraBrightness),
    auraHeight: pickInt(input.auraHeight, CONFIG_RANGES.auraHeight, safeBase.auraHeight),
    auraTone: pickEnum(input.auraTone, CONFIG_ENUMS.auraTone, safeBase.auraTone),
    auraScope: pickEnum(input.auraScope, CONFIG_ENUMS.auraScope, safeBase.auraScope),
    auraSpeed: pickEnum(input.auraSpeed, CONFIG_ENUMS.auraSpeed, safeBase.auraSpeed),
    chatRipple: pickEnum(input.chatRipple, CONFIG_ENUMS.chatRipple, safeBase.chatRipple),
    rippleStyle: pickEnum(input.rippleStyle, CONFIG_ENUMS.rippleStyle, safeBase.rippleStyle),
    rippleScope: pickEnum(input.rippleScope, CONFIG_ENUMS.rippleScope, safeBase.rippleScope),
    rippleCharset: pickEnum(input.rippleCharset, CONFIG_ENUMS.rippleCharset, safeBase.rippleCharset),
    rippleDensity: pickEnum(input.rippleDensity, CONFIG_ENUMS.rippleDensity, safeBase.rippleDensity),
    rippleSpeed: pickEnum(input.rippleSpeed, CONFIG_ENUMS.rippleSpeed, safeBase.rippleSpeed),
    rippleInteractiveOnly: pickBool(input.rippleInteractiveOnly, safeBase.rippleInteractiveOnly),
    ripplePointer: pickBool(input.ripplePointer, safeBase.ripplePointer),
    streamFeather: pickBool(input.streamFeather, safeBase.streamFeather),
    reducedMotion: pickEnum(input.reducedMotion, CONFIG_ENUMS.reducedMotion, safeBase.reducedMotion),
    mascot: normalizeMascotValue(input.mascot, safeBase.mascot),
    mascotHabitat: pickEnum(input.mascotHabitat, CONFIG_ENUMS.mascotHabitat, safeBase.mascotHabitat),
    pulseSkin: pickBool(input.pulseSkin, safeBase.pulseSkin),
    pulseCompact: pickBool(input.pulseCompact, safeBase.pulseCompact),
    bgMode: pickEnum(input.bgMode, CONFIG_ENUMS.bgMode, safeBase.bgMode),
    bgShader: pickEnum(input.bgShader, CONFIG_ENUMS.bgShader, safeBase.bgShader),
    bgShaderSpeed: pickEnum(input.bgShaderSpeed, CONFIG_ENUMS.bgShaderSpeed, safeBase.bgShaderSpeed),
    bgShaderQuality: pickEnum(input.bgShaderQuality, CONFIG_ENUMS.bgShaderQuality, safeBase.bgShaderQuality),
    bgWallpaperId: normalizeWallpaperId(input.bgWallpaperId, safeBase.bgWallpaperId),
    bgOpacity: pickInt(input.bgOpacity, CONFIG_RANGES.bgOpacity, safeBase.bgOpacity),
    bgBlur: pickInt(input.bgBlur, CONFIG_RANGES.bgBlur, safeBase.bgBlur),
    bgAutoPalette: pickBool(input.bgAutoPalette, safeBase.bgAutoPalette),
    bgTintStrength: pickInt(input.bgTintStrength, CONFIG_RANGES.bgTintStrength, safeBase.bgTintStrength),
    bgTone: pickEnum(input.bgTone, CONFIG_ENUMS.bgTone, safeBase.bgTone),
    bgPalette: sanitizeBgPalette(input.bgPalette, safeBase.bgPalette),
    engineMode: pickEnum(input.engineMode, CONFIG_ENUMS.engineMode, safeBase.engineMode),
    adAstraKeepMascot: pickBool(input.adAstraKeepMascot, safeBase.adAstraKeepMascot),
  };
}

export function readConfig(configPath = getConfigPath()) {
  try {
    if (!fs.existsSync(configPath)) {
      return { ...DEFAULT_CONFIG };
    }
    const rawText = stripBom(fs.readFileSync(configPath, 'utf8'));
    if (!rawText.trim()) {
      return { ...DEFAULT_CONFIG };
    }
    const parsed = JSON.parse(rawText);
    return sanitizeConfig(parsed, DEFAULT_CONFIG);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function writeConfig(patch, configPath = getConfigPath()) {
  const current = readConfig(configPath);
  const next = sanitizeConfig(patch, current);
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true });

  const tmpPath = path.join(
    dir,
    `.config.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`,
  );
  const payload = `${JSON.stringify(next, null, 2)}\n`;
  fs.writeFileSync(tmpPath, payload, 'utf8');
  try {
    fs.renameSync(tmpPath, configPath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
  return next;
}

export function resetConfig(configPath = getConfigPath()) {
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.config.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`,
  );
  const next = { ...DEFAULT_CONFIG };
  fs.writeFileSync(tmpPath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  try {
    fs.renameSync(tmpPath, configPath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
  return next;
}

export function safeRealpath(targetPath) {
  try {
    return fs.realpathSync.native(targetPath);
  } catch {
    return path.resolve(targetPath);
  }
}

export function watchConfig(onChange, configPath = getConfigPath()) {
  const dir = path.dirname(configPath);
  fs.mkdirSync(dir, { recursive: true });
  const realDir = safeRealpath(dir);
  const fileName = path.basename(configPath).toLowerCase();

  let timer = null;
  let closed = false;
  let lastSerialized = JSON.stringify(readConfig(configPath));

  const trigger = () => {
    if (closed) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      if (closed) return;
      const next = readConfig(configPath);
      const serialized = JSON.stringify(next);
      if (serialized !== lastSerialized) {
        lastSerialized = serialized;
        try {
          onChange(next);
        } catch {}
      }
    }, 120);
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
