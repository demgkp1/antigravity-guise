(function(exports) {
  'use strict';

  const STYLE_ID = 'agy-guise-pulse-skin';
  const PULSE_HOST_SELECTOR = '#ag-pulse-status-bar, [id^="ag-pulse-status-bar"], [data-ag-pulse-bar="true"]';
  const OBSERVER_DEBOUNCE_MS = 150;

  const THEME_PALETTES = {
    obsidian: {
      scheme: 'dark',
      background: '#0B0B0E',
      card: '#141418',
      popoverBg: 'rgba(13, 14, 18, 0.94)',
      chipBg: '#1C1D24C7',
      chipBorder: '#DAE4FF11',
      control: 'rgba(255, 255, 255, 0.06)',
      hover: 'rgba(255, 255, 255, 0.10)',
      foreground: '#F2F2F5',
      label: '#C4C4CE',
      muted: '#8A8A98',
      subtle: '#626270',
      border: '#DCE6FF1B',
      separator: '#DAE4FF0D',
      track: 'rgba(218, 228, 255, 0.10)',
      ringTrack: 'rgba(218, 228, 255, 0.14)',
      dot: 'rgba(218, 228, 255, 0.28)',
      shadow: 'rgba(0, 0, 0, 0.70)',
      insetSheen: 'inset 0 1px 0 #FFFFFF18',
      cardShadow: '0 1px 2px #00000070, 0 8px 20px -6px #0000007A, 0 20px 44px -14px #0000009E',
      guideCaretBg: 'rgba(13, 14, 18, 0.96)',
      isLight: false,
    },
    warm: {
      scheme: 'dark',
      background: '#141413',
      card: '#1B1A18',
      popoverBg: 'rgba(24, 22, 20, 0.95)',
      chipBg: '#262421C7',
      chipBorder: '#F5F0E614',
      control: 'rgba(245, 240, 230, 0.065)',
      hover: 'rgba(245, 240, 230, 0.105)',
      foreground: '#F2EFE9',
      label: '#CEC8BC',
      muted: '#A39E93',
      subtle: '#6E6A61',
      border: '#F5F0E61E',
      separator: '#F5F0E60E',
      track: 'rgba(245, 240, 230, 0.11)',
      ringTrack: 'rgba(245, 240, 230, 0.15)',
      dot: 'rgba(245, 240, 230, 0.30)',
      shadow: 'rgba(0, 0, 0, 0.72)',
      insetSheen: 'inset 0 1px 0 #F5F0E618',
      cardShadow: '0 1px 2px #00000074, 0 8px 20px -6px #0000007E, 0 20px 44px -14px #000000A2',
      guideCaretBg: 'rgba(24, 22, 20, 0.96)',
      isLight: false,
    },
    light: {
      scheme: 'light',
      background: '#F4F7FB',
      card: '#FFFFFF',
      popoverBg: 'rgba(252, 253, 254, 0.975)',
      chipBg: '#E2E9F5CC',
      chipBorder: '#0F172A24',
      control: 'rgba(15, 23, 42, 0.06)',
      hover: 'rgba(15, 23, 42, 0.095)',
      foreground: '#0F172A',
      label: '#334155',
      muted: '#4B5B73',
      subtle: '#596880',
      border: '#0F172A1F',
      separator: '#0F172A18',
      track: 'rgba(15, 23, 42, 0.11)',
      ringTrack: 'rgba(15, 23, 42, 0.15)',
      dot: 'rgba(15, 23, 42, 0.28)',
      shadow: 'rgba(15, 23, 42, 0.18)',
      insetSheen: 'inset 0 1px 0 rgba(255, 255, 255, 0.95)',
      cardShadow: '0 1px 2px rgba(15, 23, 42, 0.06), 0 8px 20px -6px rgba(15, 23, 42, 0.11), 0 20px 44px -14px rgba(15, 23, 42, 0.14)',
      guideCaretBg: 'rgba(252, 253, 254, 0.98)',
      isLight: true,
    },
  };

  const ACCENT_PALETTES = {
    dark: {
      cobalt: {
        primary: '#4285F4',
        emphasis: '#60A5FA',
        c2: '#9B72CB',
        c3: '#EA4335',
        c4: '#FBBC04',
        glow: 'rgba(66, 133, 244, 0.34)',
        tint: 'rgba(66, 133, 244, 0.16)',
        borderGlow: 'rgba(96, 165, 250, 0.42)',
      },
      iris: {
        primary: '#8B5CF6',
        emphasis: '#A78BFA',
        c2: '#A78BFA',
        c3: '#C084FC',
        c4: '#DDD6FE',
        glow: 'rgba(139, 92, 246, 0.34)',
        tint: 'rgba(139, 92, 246, 0.16)',
        borderGlow: 'rgba(167, 139, 250, 0.42)',
      },
      amber: {
        primary: '#F59E0B',
        emphasis: '#FBBF24',
        c2: '#FBBF24',
        c3: '#EA580C',
        c4: '#FDE68A',
        glow: 'rgba(245, 158, 11, 0.32)',
        tint: 'rgba(245, 158, 11, 0.16)',
        borderGlow: 'rgba(251, 191, 36, 0.42)',
      },
      mono: {
        primary: '#E2E8F0',
        emphasis: '#F8FAFC',
        c2: '#94A3B8',
        c3: '#CBD5E1',
        c4: '#F8FAFC',
        glow: 'rgba(226, 232, 240, 0.24)',
        tint: 'rgba(226, 232, 240, 0.12)',
        borderGlow: 'rgba(226, 232, 240, 0.36)',
      },
    },
    light: {
      cobalt: {
        primary: '#2563EB',
        emphasis: '#1D4ED8',
        c2: '#4285F4',
        c3: '#9B72CB',
        c4: '#EA4335',
        glow: 'rgba(37, 99, 235, 0.24)',
        tint: 'rgba(37, 99, 235, 0.11)',
        borderGlow: 'rgba(37, 99, 235, 0.34)',
      },
      iris: {
        primary: '#7C3AED',
        emphasis: '#6D28D9',
        c2: '#8B5CF6',
        c3: '#A855F7',
        c4: '#C4B5FD',
        glow: 'rgba(124, 58, 237, 0.24)',
        tint: 'rgba(124, 58, 237, 0.11)',
        borderGlow: 'rgba(124, 58, 237, 0.34)',
      },
      amber: {
        primary: '#D97706',
        emphasis: '#B45309',
        c2: '#F59E0B',
        c3: '#EA580C',
        c4: '#FCD34D',
        glow: 'rgba(217, 119, 6, 0.24)',
        tint: 'rgba(217, 119, 6, 0.12)',
        borderGlow: 'rgba(217, 119, 6, 0.34)',
      },
      mono: {
        primary: '#1E293B',
        emphasis: '#0F172A',
        c2: '#475569',
        c3: '#64748B',
        c4: '#94A3B8',
        glow: 'rgba(30, 41, 59, 0.18)',
        tint: 'rgba(30, 41, 59, 0.09)',
        borderGlow: 'rgba(30, 41, 59, 0.28)',
      },
    },
  };

  const LIGHT_THEMES = new Set(['light', 'paper', 'washi-light', 'eclipse-light', 'astra-light']);
  const KNOWN_THEMES = new Set([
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
  ]);

  const THEME_COBALT_OVERRIDES = {
    warm: { primary: '#D97757', emphasis: '#E59377' },
    forest: { primary: '#10B981', emphasis: '#34D399' },
    washi: {
      primary: '#F67D62',
      emphasis: '#F7966B',
      c2: '#F2BE42',
      c3: '#E0923A',
      c4: '#D95B43',
    },
    'washi-light': {
      primary: '#B03016',
      emphasis: '#A83212',
      c2: '#C98A14',
      c3: '#5A6B78',
      c4: '#8C260C',
    },
    eclipse: {
      primary: '#F2BF4E',
      emphasis: '#8AB8D8',
      c2: '#FBD97D',
      c3: '#8AB8D8',
      c4: '#D99E2C',
    },
    'eclipse-light': {
      primary: '#236479',
      emphasis: '#1F5B70',
      c2: '#7E8DC6',
      c3: '#D8CCE4',
      c4: '#E8A88A',
    },
    impasto: {
      primary: '#D4AE5E',
      emphasis: '#E3C88A',
      c2: '#5E9C94',
      c3: '#4A78AE',
      c4: '#B8693F',
    },
    starvault: {
      primary: '#a78bfa',
      emphasis: '#C4B5FD',
      c2: '#38BDF8',
      c3: '#F472B6',
      c4: '#FCD34D',
    },
    astra: {
      primary: '#d6493f',
      emphasis: '#E86F66',
      c2: '#D99B38',
      c3: '#3B9A9C',
      c4: '#F2B84B',
    },
    'astra-light': {
      primary: '#b93a32',
      emphasis: '#9E2F28',
      c2: '#B87A1E',
      c3: '#2B7A7C',
      c4: '#8F2D27',
    },
  };

  const COMPUTED_THEME_VAR_MAP = [
    ['background', '--background'],
    ['card', '--card'],
    ['popoverBg', '--guise-menu-bg'],
    ['chipBg', '--guise-pill-bg'],
    ['chipBorder', '--card-border'],
    ['foreground', '--foreground'],
    ['label', '--secondary-foreground'],
    ['muted', '--muted-foreground'],
    ['subtle', '--placeholder'],
    ['border', '--guise-menu-bd'],
    ['separator', '--border'],
    ['insetSheen', '--guise-sp'],
    ['cardShadow', '--guise-cx'],
  ];

  const CORNER_RADII = {
    sharp: { chip: '6px', card: '8px', item: '5px' },
    balanced: { chip: '999px', card: '12px', item: '7px' },
    soft: { chip: '999px', card: '16px', item: '9px' },
  };

  const SURFACE_BLUR_FILTERS = {
    off: 'none',
    light: 'blur(8px) saturate(130%)',
    standard: 'blur(16px) saturate(140%)',
    rich: 'blur(24px) saturate(150%)',
  };

  const HEX_RGB_RE = /^#[0-9a-fA-F]{6}$/;

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function parseHexRgb(hex) {
    if (typeof hex !== 'string') return null;
    const trimmed = hex.trim();
    if (!HEX_RGB_RE.test(trimmed)) return null;
    const val = parseInt(trimmed.slice(1), 16);
    return [(val >> 16) & 255, (val >> 8) & 255, val & 255];
  }

  function parseCssColorRgb(color) {
    if (typeof color !== 'string') return null;
    const trimmed = color.trim();
    const hex6 = parseHexRgb(trimmed);
    if (hex6) return hex6;
    if (/^#[0-9a-fA-F]{8}$/.test(trimmed)) {
      const val = parseInt(trimmed.slice(1, 7), 16);
      return [(val >> 16) & 255, (val >> 8) & 255, val & 255];
    }
    if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
      return [
        parseInt(trimmed[1] + trimmed[1], 16),
        parseInt(trimmed[2] + trimmed[2], 16),
        parseInt(trimmed[3] + trimmed[3], 16),
      ];
    }
    const rgbMatch = trimmed.match(
      /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)(?:\s*[,/]\s*[0-9.%]+)?\s*\)$/i
    );
    if (!rgbMatch) return null;
    const rgb = [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
    return rgb.every((n) => Number.isFinite(n)) ? rgb : null;
  }

  function rgbToHex(rgb) {
    const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`.toUpperCase();
  }

  function rgbaStr(rgb, alpha) {
    return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha})`;
  }

  function rgbToHsl(rgb) {
    const r = rgb[0] / 255;
    const g = rgb[1] / 255;
    const b = rgb[2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) * 0.5;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [(h * 60) % 360, s, l];
  }

  function hslToRgb(h, s, l) {
    const hue = ((h % 360) + 360) % 360 / 360;
    const sat = clamp01(s);
    const lig = clamp01(l);
    if (sat === 0) {
      const v = Math.round(lig * 255);
      return [v, v, v];
    }
    const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
    const p = 2 * lig - q;
    const hue2rgb = (t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    return [
      Math.round(hue2rgb(hue + 1 / 3) * 255),
      Math.round(hue2rgb(hue) * 255),
      Math.round(hue2rgb(hue - 1 / 3) * 255),
    ];
  }

  function relativeLuminance(rgb) {
    const lin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
  }

  function deriveAccentVisuals(primaryRgb, emphasisRgb, isLight) {
    const borderRgb = isLight ? primaryRgb : (emphasisRgb || primaryRgb);
    return {
      glow: rgbaStr(primaryRgb, isLight ? 0.24 : 0.34),
      tint: rgbaStr(primaryRgb, isLight ? 0.11 : 0.16),
      borderGlow: rgbaStr(borderRgb, isLight ? 0.36 : 0.42),
      contrastText: relativeLuminance(primaryRgb) > 0.38 ? '#0F172A' : '#FFFFFF',
    };
  }

  function deriveCustomPulseAccent(hex, isLight) {
    const rgb = parseHexRgb(hex);
    if (!rgb) return null;
    const [h, s, l] = rgbToHsl(rgb);
    const primaryRgb = isLight
      ? hslToRgb(h, s, Math.max(0.32, Math.min(0.50, l)))
      : hslToRgb(h, s, Math.max(0.50, Math.min(0.68, l)));
    const emphasisRgb = isLight
      ? hslToRgb(h, Math.min(1, s * 1.05), Math.max(0.24, Math.min(0.40, l * 0.74)))
      : hslToRgb(h, Math.min(1, s * 0.95), Math.max(0.64, Math.min(0.84, Math.max(l + 0.12, 0.66))));
    const c2Rgb = isLight
      ? hslToRgb(h + 24, Math.max(0.25, Math.min(0.92, s)), Math.max(0.36, Math.min(0.54, l * 0.88)))
      : hslToRgb(h + 24, Math.max(0.25, Math.min(0.92, s)), Math.max(0.52, Math.min(0.70, l + 0.04)));
    const c3Rgb = isLight
      ? hslToRgb(h + 52, Math.max(0.25, Math.min(0.92, s)), Math.max(0.36, Math.min(0.54, l * 0.85)))
      : hslToRgb(h + 52, Math.max(0.25, Math.min(0.92, s)), Math.max(0.50, Math.min(0.68, l)));
    const c4Rgb = isLight
      ? hslToRgb(h + 75, Math.max(0.25, Math.min(0.90, s)), 0.68)
      : hslToRgb(h + 75, Math.max(0.20, Math.min(0.85, s)), 0.82);
    return Object.assign(
      {
        primary: rgbToHex(primaryRgb),
        emphasis: rgbToHex(emphasisRgb),
        c2: rgbToHex(c2Rgb),
        c3: rgbToHex(c3Rgb),
        c4: rgbToHex(c4Rgb),
      },
      deriveAccentVisuals(primaryRgb, emphasisRgb, isLight)
    );
  }

  function normalizeTheme(theme) {
    const raw = typeof theme === 'string' ? theme.trim().toLowerCase() : '';
    return KNOWN_THEMES.has(raw) ? raw : 'obsidian';
  }

  function getBaseThemePalette(themeId) {
    if (LIGHT_THEMES.has(themeId)) return THEME_PALETTES.light;
    if (themeId === 'warm') return THEME_PALETTES.warm;
    return THEME_PALETTES.obsidian;
  }

  function readComputedTokens() {
    if (
      typeof document === 'undefined' ||
      !document.documentElement ||
      document.documentElement.getAttribute?.('data-agy-guise') !== '1' ||
      typeof getComputedStyle !== 'function'
    ) {
      return null;
    }
    let style;
    try {
      style = getComputedStyle(document.documentElement);
    } catch {
      return null;
    }
    if (!style || typeof style.getPropertyValue !== 'function') return null;

    const readVar = (name) => {
      try {
        const val = style.getPropertyValue(name);
        return typeof val === 'string' ? val.trim() : '';
      } catch {
        return '';
      }
    };

    const theme = {};
    for (const [key, varName] of COMPUTED_THEME_VAR_MAP) {
      const val = readVar(varName);
      if (!val) continue;
      if (key === 'separator' && val.toLowerCase() === 'transparent') continue;
      theme[key] = val;
    }

    return {
      theme,
      primary: readVar('--primary'),
      link: readVar('--link'),
      c2: readVar('--guise-prism-c2'),
      c3: readVar('--guise-prism-c3'),
      c4: readVar('--guise-prism-c4'),
    };
  }

  function resolvePopoverBg(t, surfaceBlur) {
    if (surfaceBlur !== 'off') return t.popoverBg;
    return t.popoverBg.replace(/,\s*0\.\d+\)$/, (m) => {
      if (t.isLight) return ', 0.995)';
      return ', 0.985)';
    });
  }

  function resolveConfig(getConfig) {
    const raw = typeof getConfig === 'function' ? getConfig() : null;
    const cfg = raw && typeof raw === 'object' ? raw : {};
    const theme = normalizeTheme(cfg.theme);
    const accentGroup = LIGHT_THEMES.has(theme) ? ACCENT_PALETTES.light : ACCENT_PALETTES.dark;
    const rawAccent = typeof cfg.accent === 'string' ? cfg.accent.trim().toLowerCase() : '';
    const accent = Object.prototype.hasOwnProperty.call(accentGroup, rawAccent) ? rawAccent : 'cobalt';
    const rawCustomAccent = typeof cfg.customAccent === 'string' ? cfg.customAccent.trim() : '';
    const customAccent = parseHexRgb(rawCustomAccent) ? rawCustomAccent.toUpperCase() : '';
    const rawCorners = typeof cfg.corners === 'string' ? cfg.corners.trim().toLowerCase() : '';
    const corners = Object.prototype.hasOwnProperty.call(CORNER_RADII, rawCorners) ? rawCorners : 'balanced';
    const rawBlur = typeof cfg.surfaceBlur === 'string' ? cfg.surfaceBlur.trim().toLowerCase() : 'standard';
    const surfaceBlur = Object.prototype.hasOwnProperty.call(SURFACE_BLUR_FILTERS, rawBlur) ? rawBlur : 'standard';
    const pulseSkin = cfg.pulseSkin !== false;
    const pulseCompact = cfg.pulseCompact === true;
    return { theme, accent, customAccent, corners, surfaceBlur, pulseSkin, pulseCompact };
  }

  function resolveAccentPalette(themeId, accentKey, customPalette, isLight, computed) {
    if (customPalette) return customPalette;
    const accentGroup = isLight ? ACCENT_PALETTES.light : ACCENT_PALETTES.dark;
    const resolvedAccentKey = Object.prototype.hasOwnProperty.call(accentGroup, accentKey) ? accentKey : 'cobalt';
    const a = Object.assign({}, accentGroup[resolvedAccentKey]);

    if (resolvedAccentKey === 'cobalt' && Object.prototype.hasOwnProperty.call(THEME_COBALT_OVERRIDES, themeId)) {
      Object.assign(a, THEME_COBALT_OVERRIDES[themeId]);
      const primaryRgb = parseCssColorRgb(a.primary);
      if (primaryRgb) {
        Object.assign(a, deriveAccentVisuals(primaryRgb, parseCssColorRgb(a.emphasis), isLight));
      }
    }

    if (computed) {
      if (computed.c2) a.c2 = computed.c2;
      if (computed.c3) a.c3 = computed.c3;
      if (computed.c4) a.c4 = computed.c4;
      if (computed.link) a.emphasis = computed.link;
      if (computed.primary) {
        a.primary = computed.primary;
        const primaryRgb = parseCssColorRgb(computed.primary);
        if (primaryRgb) {
          Object.assign(a, deriveAccentVisuals(primaryRgb, parseCssColorRgb(a.emphasis), isLight));
        }
      }
    }

    return a;
  }

  function buildPulseCss(resolved) {
    const cfg = resolved && typeof resolved === 'object' ? resolved : {};
    const themeId = normalizeTheme(cfg.theme);
    const computed = readComputedTokens();
    const t = Object.assign({}, getBaseThemePalette(themeId), computed ? computed.theme : null);
    const customPalette = cfg.customAccent
      ? deriveCustomPulseAccent(cfg.customAccent, t.isLight)
      : null;
    const a = resolveAccentPalette(themeId, cfg.accent, customPalette, t.isLight, computed);
    const cornersKey = Object.prototype.hasOwnProperty.call(CORNER_RADII, cfg.corners)
      ? cfg.corners
      : 'balanced';
    const r = CORNER_RADII[cornersKey];
    const blurFilter = SURFACE_BLUR_FILTERS[cfg.surfaceBlur] || SURFACE_BLUR_FILTERS.standard;
    const popoverBg = resolvePopoverBg(t, cfg.surfaceBlur);
    const accentContrast = a.contrastText || (t.isLight ? '#FFFFFF' : '#0F172A');
    const compactCss = cfg.pulseCompact
      ? `
.bar {
  gap: 3px !important;
  padding: 1px 0 !important;
}

button.chip {
  min-height: 20px !important;
  padding: 1px 7px !important;
  font-size: 10.5px !important;
  line-height: 1.2 !important;
}

:host(:not(.icons-only):not(.narrow)) button.chip {
  padding: 1px 7px !important;
}
`
      : '';

    return `
/* agy-guise Obsidian Prism antigravity-pulse Shadow DOM skin */
:host {
  --pulse-scheme: ${t.scheme} !important;
  --pulse-background: ${t.background} !important;
  --pulse-card: ${t.card} !important;
  --pulse-foreground: ${t.foreground} !important;
  --pulse-label: ${t.label} !important;
  --pulse-chip: ${t.label} !important;
  --pulse-muted: ${t.muted} !important;
  --pulse-subtle: ${t.subtle} !important;
  --pulse-hover: ${t.hover} !important;
  --pulse-hover-text: ${t.foreground} !important;
  --pulse-border: ${t.border} !important;
  --pulse-separator: ${t.separator} !important;
  --pulse-track: ${t.track} !important;
  --pulse-ring-track: ${t.ringTrack} !important;
  --pulse-control: ${t.control} !important;
  --pulse-dot: ${t.dot} !important;
  --pulse-shadow: ${t.shadow} !important;
  --pulse-accent: ${a.primary} !important;
  --pulse-ring: ${a.primary} !important;
  --pulse-emphasis: ${a.emphasis} !important;
  --pulse-accent-contrast: ${accentContrast} !important;
  color: ${t.foreground} !important;
}

/* Safety guards: never reveal hidden cards or blocked host */
:host([data-layout=blocked]) {
  display: none !important;
}

.card[hidden],
section.card[hidden],
#language-guide[hidden],
.language-guide[hidden] {
  display: none !important;
}

.bar {
  gap: 5px !important;
  padding: 2px 0 !important;
  background: transparent !important;
}

:host([data-placement="footer"]) .bar {
  border-top: 1px solid ${t.separator} !important;
  padding-top: 4px !important;
}

button.chip {
  min-height: 24px !important;
  border-radius: ${r.chip} !important;
  background: ${t.chipBg} !important;
  border: 1px solid ${t.chipBorder} !important;
  color: ${t.label} !important;
  box-shadow: ${t.insetSheen} !important;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, box-shadow 160ms ease !important;
}

:host(:not(.icons-only):not(.narrow)) button.chip {
  padding: 2px 9px !important;
}

button.chip:hover,
button.chip[aria-expanded="true"] {
  background: ${t.hover} !important;
  border-color: ${a.borderGlow} !important;
  color: ${t.foreground} !important;
  box-shadow: ${t.insetSheen}, 0 0 10px -2px ${a.glow} !important;
}

button.chip strong {
  color: ${t.foreground} !important;
}

.dot {
  background: ${t.dot} !important;
}

#context-ring,
.context-ring {
  background: conic-gradient(var(--ring-color, ${a.primary}) var(--used-angle, 0deg), ${t.ringTrack} 0) !important;
  filter: drop-shadow(0 0 3px ${a.glow});
}

.track,
.quota-section .quota-track,
.cache-meter,
.sibling-bar {
  background: ${t.track} !important;
  border-radius: 999px !important;
}

.track i,
.quota-track .track-actual {
  background: linear-gradient(90deg, ${a.primary}, ${a.c2} 52%, ${a.c3}) !important;
}

#cache-seg-read {
  background: linear-gradient(90deg, ${a.primary}, ${a.c2}) !important;
}

section.card,
.card {
  position: fixed;
  inset: auto;
  border-radius: ${r.card} !important;
  background: ${popoverBg} !important;
  border: 1px solid ${t.border} !important;
  color: ${t.foreground} !important;
  box-shadow: ${t.insetSheen}, ${t.cardShadow} !important;
  backdrop-filter: ${blurFilter} !important;
  -webkit-backdrop-filter: ${blurFilter} !important;
}

.card::backdrop,
.language-guide::backdrop {
  background: transparent;
  pointer-events: none;
}

#language-guide,
.language-guide {
  position: fixed;
  inset: auto;
  border-radius: ${r.card} !important;
  background: ${popoverBg} !important;
  border: 1px solid ${t.border} !important;
  color: ${t.foreground} !important;
  box-shadow: ${t.insetSheen}, ${t.cardShadow} !important;
  backdrop-filter: ${blurFilter} !important;
  -webkit-backdrop-filter: ${blurFilter} !important;
}

#language-guide::after,
.language-guide::after {
  background: ${t.guideCaretBg} !important;
  border-color: ${t.border} !important;
}

.heading,
.quota-bar-head,
.quota-section + .quota-section,
.quota-siblings,
.card-language,
.speed-meta,
#usage-entry,
#transcript-details,
.collection-notice {
  border-color: ${t.separator} !important;
}

.spot-dot {
  background: ${a.primary} !important;
  box-shadow: 0 0 6px ${a.glow};
}

.rate-pill {
  border-radius: ${r.item} !important;
  color: ${a.emphasis} !important;
  background: ${a.tint} !important;
}

.quota-sibling {
  border-radius: ${r.item} !important;
  background: ${t.control} !important;
  color: ${t.label} !important;
}

.quota-sibling:hover {
  background: ${t.hover} !important;
  border-color: ${a.borderGlow} !important;
  color: ${t.foreground} !important;
}

.language-options,
.bar-placement-options,
.footer-icon-btn,
.bar-chip-toggle {
  border-radius: ${r.item} !important;
  background: ${t.control} !important;
}

.language-options .language-button[aria-pressed="true"],
.bar-place-btn[aria-pressed="true"],
.bar-chip-toggle[aria-pressed="true"] {
  background: ${t.hover} !important;
  color: ${t.foreground} !important;
  box-shadow: ${t.insetSheen}, 0 1px 3px ${t.shadow} !important;
}

.bar-chip-toggle[aria-pressed="true"] .chip-dot {
  background: ${a.primary} !important;
  box-shadow: 0 0 6px ${a.glow} !important;
}

#open-usage,
#open-context-inspector,
.reset {
  color: ${a.emphasis} !important;
}
${compactCss}`;
  }

  exports.createPulseSkinner = function({ getConfig }) {
    let observer = null;
    let debounceTimer = null;
    let retryTimer = null;
    let retryCount = 0;
    let destroyed = false;
    const touchedRoots = new Set();

    function getPulseHosts() {
      if (typeof document === 'undefined') return [];
      try {
        return Array.from(document.querySelectorAll(PULSE_HOST_SELECTOR));
      } catch {
        return [];
      }
    }

    function removeStyleFromRoot(shadowRoot) {
      if (!shadowRoot) return;
      try {
        const existing = shadowRoot.getElementById(STYLE_ID);
        if (existing && existing.parentNode) {
          existing.parentNode.removeChild(existing);
        }
      } catch {}
    }

    function clearAllInjectedStyles() {
      for (const root of touchedRoots) {
        removeStyleFromRoot(root);
      }
      touchedRoots.clear();

      for (const host of getPulseHosts()) {
        if (host && host.shadowRoot) {
          removeStyleFromRoot(host.shadowRoot);
        }
      }
    }

    function scheduleRetryIfPending(hasUnattachedHost) {
      if (destroyed || !hasUnattachedHost || retryCount >= 4) return;
      if (retryTimer) clearTimeout(retryTimer);
      retryCount += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (!destroyed) sync();
      }, 200);
    }

    function sync() {
      if (destroyed || typeof document === 'undefined') return;

      const resolved = resolveConfig(getConfig);
      if (!resolved.pulseSkin) {
        clearAllInjectedStyles();
        return;
      }

      const cssText = buildPulseCss(resolved);
      const hosts = getPulseHosts();
      let hasUnattachedHost = false;

      for (const host of hosts) {
        const shadow = host && host.shadowRoot;
        if (!shadow) {
          hasUnattachedHost = true;
          continue;
        }
        touchedRoots.add(shadow);
        let styleEl = shadow.getElementById(STYLE_ID);
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = STYLE_ID;
          styleEl.textContent = cssText;
          shadow.appendChild(styleEl);
        } else if (styleEl.textContent !== cssText) {
          styleEl.textContent = cssText;
        }
      }

      if (hasUnattachedHost) {
        scheduleRetryIfPending(true);
      } else {
        retryCount = 0;
      }
    }

    function scheduleSync() {
      if (destroyed) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        if (!destroyed) sync();
      }, OBSERVER_DEBOUNCE_MS);
    }

    function nodeTouchesPulse(node) {
      if (!node || node.nodeType !== 1) return false;
      if (node.id === STYLE_ID) return false;
      try {
        if (typeof node.matches === 'function' && node.matches(PULSE_HOST_SELECTOR)) {
          return true;
        }
        if (typeof node.querySelector === 'function' && node.querySelector(PULSE_HOST_SELECTOR)) {
          return true;
        }
      } catch {}
      return false;
    }

    function handleMutations(mutations) {
      if (destroyed) return;
      for (const m of mutations) {
        if (m.type !== 'childList') continue;
        for (const node of m.addedNodes) {
          if (nodeTouchesPulse(node)) {
            scheduleSync();
            return;
          }
        }
      }
    }

    function start() {
      if (destroyed || typeof document === 'undefined') return;
      sync();

      if (observer || typeof MutationObserver === 'undefined') return;
      const target = document.body || document.documentElement;
      if (!target) return;

      observer = new MutationObserver(handleMutations);
      observer.observe(target, { childList: true, subtree: true });
    }

    function stop() {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      stop();
      clearAllInjectedStyles();
    }

    return {
      mount: start,
      update: sync,
      start,
      stop,
      sync,
      apply: sync,
      refresh: sync,
      destroy,
    };
  };
})(typeof __modules !== 'undefined' ? __modules : {});
