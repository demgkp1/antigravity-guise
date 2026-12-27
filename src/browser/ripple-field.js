(function(exports) {
  'use strict';

  const HOST_CLASS = 'agy-guise-ripple-host';
  const STYLE_ID = 'agy-guise-ripple-style';
  const SEAT_ATTR = 'data-agy-guise-conv-seat';
  const OWN_ATTR = 'data-agy-guise-own';

  const EXCLUDED_CONTAINER_SELECTOR = [
    '[data-testid="subagent-tab-conversation"]',
    '[data-testid="side-question-tab-conversation"]',
    '[data-testid="side-question-tab-content"]',
  ].join(', ');

  const CONVERSATION_VIEW_SELECTOR = '[data-testid="conversation-view"]';
  const HOME_VIEW_SELECTOR = '.agy-home';

  const STREAMING_SELECTOR = [
    '[data-testid="input-cancel-button"]',
    '[data-testid="stop-button"]',
    '[data-testid="agent-loading"]',
  ].join(', ');

  const INTERACTIVE_DOWN_SELECTOR = [
    'button',
    'a',
    'input',
    'textarea',
    'select',
    '[role="button"]',
    '[role="menuitem"]',
    '[role="tab"]',
    '[contenteditable="true"]',
    '.monaco-editor',
    '#agy-guise-drawer-host',
    '[data-agy-guise-own="1"]',
    '.agy-guise-drawer',
    '[data-testid="sidebar-split"] > div:first-child',
    '[role="dialog"]',
    '[role="menu"]',
  ].join(', ');

  const POINTER_IGNORE_SELECTOR = [
    '#agy-guise-drawer-host',
    '[data-agy-guise-own="1"]',
    '.agy-guise-drawer',
    '[data-testid="sidebar-split"] > div:first-child',
    '[role="dialog"]',
    '[role="menu"]',
    '.agy-overlay',
    '[data-testid="model-selector-panel"]',
    '[data-testid="slash-command-menu"]',
    '[data-testid="permissions-menu"]',
    '[data-testid="subagent-tab-conversation"]',
    '[data-testid="side-question-tab-conversation"]',
    '[data-testid="side-question-tab-content"]',
  ].join(', ');

  const CHARSETS = {
    alnum: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
    kana: '0123456789ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ',
    matrix: '010101{}[]<>/\\|_+-=*#$@%&',
    dots: '·∘○•✦✧◦∙⋅',
  };
  const DIGIT_COUNT = 10;
  const HEX_RGB_RE = /^#[0-9a-fA-F]{6}$/;

  const RIPPLE_LEVELS = {
    subtle: 0.65,
    medium: 0.9,
    full: 1.15,
  };

  const RIPPLE_DENSITY_SPECS = {
    sparse: { stepMult: 1.35, fontPx: 11 },
    normal: { stepMult: 1.0, fontPx: 10 },
    dense: { stepMult: 0.78, fontPx: 9 },
  };

  const RIPPLE_SPEED_SPECS = {
    calm: { c2: 0.145, mutateMult: 0.55, pointerMult: 0.78 },
    normal: { c2: 0.215, mutateMult: 1.0, pointerMult: 1.0 },
    lively: { c2: 0.235, mutateMult: 1.5, pointerMult: 1.32 },
  };

  const STARDUST_COUNTS = { sparse: 32, normal: 64, dense: 110 };
  const STARDUST_SPEEDS = { calm: 0.55, normal: 1.0, lively: 1.6 };
  const RAIN_COUNTS = { sparse: 26, normal: 54, dense: 92 };
  const RAIN_SPEEDS = { calm: 0.6, normal: 1.0, lively: 1.55 };
  const CONSTELLATION_COUNTS = { sparse: 24, normal: 44, dense: 72 };
  const CONSTELLATION_LINK_DIST = { sparse: 140, normal: 120, dense: 105 };
  const CONSTELLATION_SPEEDS = { calm: 0.55, normal: 1.0, lively: 1.6 };

  const INTERACTIVE_FADE_MS = 1500;
  const STARDUST_REVEAL_RADIUS = 190;
  const RAIN_REVEAL_RADIUS = 210;
  const CONSTELLATION_REVEAL_RADIUS = 220;

  const SURFACE_GRID = {
    conv: { stepX: 9, stepY: 16, maxDpr: 1.25 },
    home: { stepX: 8, stepY: 16, maxDpr: 1.5 },
  };

  const ACTIVE_FRAME_MS = 1000 / 30;
  const CALM_FRAME_MS = 1000 / 22;
  const SUBTLE_IDLE_FRAME_MS = 1000 / 12;
  const SUBTLE_IDLE_DELAY_MS = 1200;
  const DOM_DEBOUNCE_MS = 250;

  const LIGHT_THEMES = new Set(['light', 'paper', 'washi-light', 'eclipse-light', 'astra-light']);

  // 6 spectral rows per tone/mode:
  // [0]=base neutral ink, [1]=prism C0, [2]=prism C1, [3]=prism C2, [4]=prism C3, [5]=crest shimmer
  const TONE_PALETTES = {
    cobalt: {
      dark: [
        [182, 198, 224],
        [66, 133, 244],  // Cobalt
        [155, 114, 203], // Violet
        [234, 67, 53],   // Coral
        [251, 188, 4],   // Amber
        [226, 238, 255],
      ],
      light: [
        [71, 85, 105],
        [37, 99, 235],
        [124, 58, 237],
        [220, 38, 38],
        [217, 119, 6],
        [30, 58, 138],
      ],
    },
    prism: {
      dark: [
        [182, 198, 224],
        [66, 133, 244],
        [155, 114, 203],
        [234, 67, 53],
        [251, 188, 4],
        [234, 244, 255],
      ],
      light: [
        [71, 85, 105],
        [37, 99, 235],
        [124, 58, 237],
        [220, 38, 38],
        [217, 119, 6],
        [30, 58, 138],
      ],
    },
    iris: {
      dark: [
        [192, 184, 228],
        [124, 58, 237],
        [168, 85, 247],
        [236, 72, 153],
        [99, 102, 241],
        [236, 224, 255],
      ],
      light: [
        [76, 65, 112],
        [109, 40, 217],
        [147, 51, 234],
        [219, 39, 119],
        [79, 70, 229],
        [59, 7, 100],
      ],
    },
    amber: {
      dark: [
        [222, 204, 178],
        [245, 158, 11],
        [251, 113, 133],
        [234, 88, 12],
        [253, 224, 71],
        [255, 240, 200],
      ],
      light: [
        [92, 74, 52],
        [217, 119, 6],
        [225, 29, 72],
        [194, 65, 12],
        [180, 120, 4],
        [120, 53, 15],
      ],
    },
    warm: {
      dark: [
        [216, 198, 176],
        [242, 166, 90],
        [234, 114, 114],
        [251, 191, 36],
        [194, 138, 214],
        [255, 238, 214],
      ],
      light: [
        [88, 76, 62],
        [202, 108, 24],
        [210, 68, 68],
        [196, 132, 10],
        [142, 74, 168],
        [102, 52, 18],
      ],
    },
    neon: {
      dark: [
        [180, 216, 232],
        [56, 189, 248],
        [168, 85, 247],
        [244, 63, 94],
        [52, 211, 153],
        [224, 250, 255],
      ],
      light: [
        [51, 75, 92],
        [2, 132, 199],
        [126, 34, 206],
        [225, 29, 72],
        [5, 150, 105],
        [12, 74, 110],
      ],
    },
    mono: {
      dark: [
        [180, 190, 206],
        [148, 163, 184],
        [203, 213, 225],
        [100, 116, 139],
        [226, 232, 240],
        [241, 245, 249],
      ],
      light: [
        [71, 85, 105],
        [100, 116, 139],
        [71, 85, 105],
        [51, 65, 85],
        [148, 163, 184],
        [15, 23, 42],
      ],
    },
    starvault: {
      dark: [
        [196, 192, 232],
        [167, 139, 250], // #A78BFA
        [56, 189, 248],  // #38BDF8
        [244, 114, 182], // #F472B6
        [252, 211, 77],  // #FCD34D
        [237, 233, 254],
      ],
      light: [
        [72, 66, 108],
        [124, 58, 237],
        [2, 132, 199],
        [219, 39, 119],
        [217, 119, 6],
        [59, 7, 100],
      ],
    },
    astra: {
      dark: [
        [212, 206, 196],
        [214, 73, 63],   // #D6493F
        [217, 155, 56],  // #D99B38
        [59, 154, 156],  // #3B9A9C
        [242, 184, 75],  // #F2B84B
        [248, 234, 214],
      ],
      light: [
        [68, 63, 56],
        [185, 58, 50],   // #B93A32
        [184, 122, 30],  // #B87A1E
        [43, 122, 124],  // #2B7A7C
        [143, 45, 39],   // #8F2D27
        [92, 32, 24],
      ],
    },
  };

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function rgbaStr(rgb, alpha) {
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
  }

  function parseHexRgb(hex) {
    if (typeof hex !== 'string') return null;
    const trimmed = hex.trim();
    if (!HEX_RGB_RE.test(trimmed)) return null;
    const val = parseInt(trimmed.slice(1), 16);
    return [(val >> 16) & 255, (val >> 8) & 255, val & 255];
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

  function deriveCustomRipplePalette(hex, isLight) {
    const rgb = parseHexRgb(hex);
    if (!rgb) return null;
    const [h, s, l] = rgbToHsl(rgb);
    if (isLight) {
      return [
        hslToRgb(h, Math.min(0.24, s * 0.22), 0.34),
        hslToRgb(h, Math.max(0.35, Math.min(0.95, s)), Math.max(0.34, Math.min(0.52, l * 0.82))),
        hslToRgb(h + 28, Math.max(0.35, Math.min(0.92, s)), Math.max(0.32, Math.min(0.50, l * 0.80))),
        hslToRgb(h - 26, Math.max(0.35, Math.min(0.92, s)), Math.max(0.36, Math.min(0.54, l * 0.85))),
        hslToRgb(h + 56, Math.max(0.35, Math.min(0.92, s)), Math.max(0.34, Math.min(0.52, l * 0.82))),
        hslToRgb(h, Math.min(0.85, s * 0.9), 0.24),
      ];
    }
    return [
      hslToRgb(h, Math.min(0.28, s * 0.24), 0.78),
      hslToRgb(h, Math.max(0.35, Math.min(0.95, s)), Math.max(0.52, Math.min(0.68, l))),
      hslToRgb(h + 28, Math.max(0.35, Math.min(0.92, s)), Math.max(0.54, Math.min(0.72, l + 0.05))),
      hslToRgb(h - 26, Math.max(0.35, Math.min(0.92, s)), Math.max(0.48, Math.min(0.66, l - 0.04))),
      hslToRgb(h + 56, Math.max(0.35, Math.min(0.95, s)), Math.max(0.56, Math.min(0.76, l + 0.08))),
      hslToRgb(h, Math.min(0.85, s * 0.65), 0.88),
    ];
  }

  function isOwnElement(node) {
    return !!(node && node.nodeType === 1 && typeof node.hasAttribute === 'function' && node.hasAttribute(OWN_ATTR));
  }

  function areAllOwnNodes(nodes) {
    if (!nodes || nodes.length === 0) return true;
    for (let i = 0; i < nodes.length; i += 1) {
      if (!isOwnElement(nodes[i])) return false;
    }
    return true;
  }

  function isInOwnBackdropPrefix(parent, el) {
    if (!parent || !el || el.parentNode !== parent) return false;
    let cur = parent.firstChild;
    while (cur) {
      if (cur === el) return true;
      if (!isOwnElement(cur)) return false;
      cur = cur.nextSibling;
    }
    return false;
  }

  function insertInBackdropSlot(parent, el) {
    if (!parent || !el) return;
    let firstContent = parent.firstChild;
    while (firstContent && (firstContent === el || isOwnElement(firstContent))) {
      firstContent = firstContent.nextSibling;
    }
    parent.insertBefore(el, firstContent || null);
  }

  function isSurfaceCandidateVisible(el) {
    if (!el || el.nodeType !== 1 || !el.isConnected) return false;
    if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return false;
    try {
      const style = window.getComputedStyle(el);
      return !(style && (style.display === 'none' || style.visibility === 'hidden'));
    } catch {
      return false;
    }
  }

  function isElementVisible(el) {
    if (!isSurfaceCandidateVisible(el)) return false;
    try {
      const style = window.getComputedStyle(el);
      if (style && style.opacity === '0') return false;
      const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
      return !!(rect && rect.width > 0 && rect.height > 0);
    } catch {
      return false;
    }
  }

  function isInExcludedContainer(el) {
    if (!el || typeof el.closest !== 'function') return false;
    return !!el.closest(EXCLUDED_CONTAINER_SELECTOR);
  }

  function getRectArea(el) {
    try {
      const r = el.getBoundingClientRect();
      return r ? Math.max(0, r.width) * Math.max(0, r.height) : 0;
    } catch {
      return 0;
    }
  }

  function findFirstCandidate(selector) {
    if (typeof document === 'undefined') return null;
    const nodes = document.querySelectorAll(selector);
    let fallback = null;
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (isInExcludedContainer(node)) continue;
      if (isElementVisible(node)) {
        return node;
      }
      if (!fallback && isSurfaceCandidateVisible(node)) {
        fallback = node;
      }
    }
    return fallback;
  }

  function smoothstep01(t) {
    const x = clamp01(t);
    return x * x * (3 - 2 * x);
  }

  function findTargetSurface(scope) {
    const activeScope = scope === 'home' || scope === 'chat' ? scope : 'all';
    if (activeScope === 'home') {
      const homeEl = findFirstCandidate(HOME_VIEW_SELECTOR);
      return homeEl ? { surface: 'home', el: homeEl } : null;
    }
    if (activeScope === 'chat') {
      const convEl = findFirstCandidate(CONVERSATION_VIEW_SELECTOR);
      return convEl ? { surface: 'conv', el: convEl } : null;
    }

    const convEl = findFirstCandidate(CONVERSATION_VIEW_SELECTOR);
    const homeEl = findFirstCandidate(HOME_VIEW_SELECTOR);

    if (convEl && homeEl) {
      if (typeof homeEl.contains === 'function' && homeEl.contains(convEl)) {
        return { surface: 'conv', el: convEl };
      }
      const convArea = getRectArea(convEl);
      const homeArea = getRectArea(homeEl);
      if (homeArea > 0 && convArea === 0) return { surface: 'home', el: homeEl };
      if (convArea > 0 && homeArea === 0) return { surface: 'conv', el: convEl };
      return { surface: 'conv', el: convEl };
    }
    if (convEl) return { surface: 'conv', el: convEl };
    if (homeEl) return { surface: 'home', el: homeEl };
    return null;
  }

  function hasVisibleStreaming() {
    if (typeof document === 'undefined') return false;
    const nodes = document.querySelectorAll(STREAMING_SELECTOR);
    for (let i = 0; i < nodes.length; i += 1) {
      if (isElementVisible(nodes[i])) return true;
    }
    return false;
  }

  function resolveConfig(cfg) {
    const safe = cfg && typeof cfg === 'object' ? cfg : {};
    const rawLevel = typeof safe.chatRipple === 'string' ? safe.chatRipple.trim().toLowerCase() : 'subtle';
    const level = rawLevel === 'off' || rawLevel === 'subtle' || rawLevel === 'medium' || rawLevel === 'full'
      ? rawLevel
      : 'subtle';

    let theme = typeof safe.theme === 'string' ? safe.theme : '';
    let accent = typeof safe.accent === 'string' ? safe.accent : '';
    let dataTheme = '';
    if (typeof document !== 'undefined' && document.documentElement) {
      if (!theme) theme = document.documentElement.getAttribute('data-guise-theme') || 'obsidian';
      if (!accent) accent = document.documentElement.getAttribute('data-guise-accent') || 'cobalt';
      dataTheme = document.documentElement.getAttribute('data-theme') || '';
    }
    const isLight = LIGHT_THEMES.has(theme) || dataTheme === 'light';
    const accentKey = Object.prototype.hasOwnProperty.call(TONE_PALETTES, accent) ? accent : 'cobalt';
    const rawTone = typeof safe.auraTone === 'string' && safe.auraTone.trim()
      ? safe.auraTone.trim().toLowerCase()
      : 'follow';
    const isFollow = rawTone === 'follow';
    let toneKey = isFollow || !Object.prototype.hasOwnProperty.call(TONE_PALETTES, rawTone)
      ? accentKey
      : rawTone;
    if (isFollow && accentKey === 'cobalt') {
      if (theme === 'warm') toneKey = 'warm';
      else if (theme === 'starvault') toneKey = 'starvault';
      else if (theme === 'astra' || theme === 'astra-light') toneKey = 'astra';
    }

    const rawCustomAccent = typeof safe.customAccent === 'string' ? safe.customAccent.trim() : '';
    const customAccent = isFollow && parseHexRgb(rawCustomAccent) ? rawCustomAccent.toLowerCase() : '';
    const customPalette = customAccent ? deriveCustomRipplePalette(customAccent, isLight) : null;

    const rawCharset = typeof safe.rippleCharset === 'string' ? safe.rippleCharset.trim().toLowerCase() : 'alnum';
    const charsetKey = Object.prototype.hasOwnProperty.call(CHARSETS, rawCharset) ? rawCharset : 'alnum';
    const charset = CHARSETS[charsetKey];

    const rawReduced = typeof safe.reducedMotion === 'string' ? safe.reducedMotion.trim().toLowerCase() : 'system';
    const reducedMotion = rawReduced === 'on' || rawReduced === 'off' ? rawReduced : 'system';

    const rawStyle = typeof safe.rippleStyle === 'string' ? safe.rippleStyle.trim().toLowerCase() : 'ripple';
    const style = rawStyle === 'stardust' || rawStyle === 'rain' || rawStyle === 'constellation'
      ? rawStyle
      : 'ripple';

    const rawScope = typeof safe.rippleScope === 'string' ? safe.rippleScope.trim().toLowerCase() : 'all';
    const scope = rawScope === 'home' || rawScope === 'chat' ? rawScope : 'all';

    const rawDensity = typeof safe.rippleDensity === 'string' ? safe.rippleDensity.trim().toLowerCase() : 'normal';
    const density = rawDensity === 'sparse' || rawDensity === 'dense' ? rawDensity : 'normal';

    const rawSpeed = typeof safe.rippleSpeed === 'string' ? safe.rippleSpeed.trim().toLowerCase() : 'normal';
    const speed = rawSpeed === 'calm' || rawSpeed === 'lively' ? rawSpeed : 'normal';

    const pointerEnabled = safe.ripplePointer !== false;
    const interactiveOnly = pointerEnabled && Boolean(safe.rippleInteractiveOnly);

    return {
      enabled: level !== 'off',
      level,
      intensity: RIPPLE_LEVELS[level] || 0.65,
      isLight,
      toneKey: customPalette ? 'custom' : toneKey,
      customAccent,
      charsetKey,
      charset,
      reducedMotion,
      style,
      scope,
      density,
      speed,
      pointerEnabled,
      interactiveOnly,
      palette: customPalette || TONE_PALETTES[toneKey][isLight ? 'light' : 'dark'],
    };
  }

  function ensureStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ID)) return;
    const styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    styleEl.setAttribute(OWN_ATTR, '1');
    styleEl.textContent = [
      `html[data-agy-guise="1"] .${HOST_CLASS} {`,
      '  position: absolute;',
      '  inset: 0;',
      '  pointer-events: none;',
      '  z-index: 0;',
      '  overflow: hidden;',
      '  background: transparent;',
      '  background-image: none;',
      '}',
      `html[data-agy-guise="1"] .${HOST_CLASS} canvas {`,
      '  display: block;',
      '  width: 100%;',
      '  height: 100%;',
      '  pointer-events: none;',
      '}',
      `html[data-agy-guise="1"] [${SEAT_ATTR}="1"]:not([data-has-browser-hole="true"]) {`,
      '  position: relative !important;',
      '  isolation: isolate !important;',
      '}',
      `html[data-agy-guise="1"] [${SEAT_ATTR}="1"]:has(> .${HOST_CLASS}) > ${CONVERSATION_VIEW_SELECTOR}:not([data-has-browser-hole="true"]) {`,
      '  position: relative !important;',
      '  z-index: 1 !important;',
      '  background: transparent !important;',
      '  background-color: transparent !important;',
      '}',
      `html[data-agy-guise="1"] [${SEAT_ATTR}="1"]:has(> .${HOST_CLASS}) > ${CONVERSATION_VIEW_SELECTOR}:not([data-has-browser-hole="true"]) [data-testid="autoscroll-viewport"]:not([data-has-browser-hole="true"]) {`,
      '  background: transparent !important;',
      '  background-color: transparent !important;',
      '}',
      `html[data-agy-guise="1"] ${HOME_VIEW_SELECTOR}:has(> .${HOST_CLASS}):not([data-has-browser-hole="true"]) {`,
      '  position: relative !important;',
      '  isolation: isolate !important;',
      '}',
      `html[data-agy-guise="1"] ${HOME_VIEW_SELECTOR}:has(> .${HOST_CLASS}):not([data-has-browser-hole="true"]) > :not([${OWN_ATTR}="1"]) {`,
      '  position: relative !important;',
      '  z-index: 1 !important;',
      '}',
      `html[data-agy-guise="1"] body[data-has-browser-hole="true"] .${HOST_CLASS},`,
      `html[data-agy-guise="1"] body[data-has-drawer-browser-hole="true"] .${HOST_CLASS} {`,
      '  display: none !important;',
      '}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function removeStyles() {
    if (typeof document === 'undefined') return;
    const styleEl = document.getElementById(STYLE_ID);
    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
    }
  }

  exports.createRippleField = function(options) {
    const getConfig = options && typeof options.getConfig === 'function' ? options.getConfig : () => ({});

    let mounted = false;
    let activated = false;
    let resolved = resolveConfig(getConfig());

    let hostEl = null;
    let canvasEl = null;
    let ctx = null;
    let viewEl = null;
    let seatEl = null;
    let currentSurface = null; // 'conv' | 'home' | null
    let addedSeatAttr = false;
    let savedSeatPosition = null;

    let rafId = null;
    let domCheckTimer = null;
    let domObserver = null;
    let envObserver = null;
    let resizeObserver = null;
    let reducedMotionMql = null;
    let prefersReducedMotion = false;
    let listenersAttached = false;
    let streamingPaused = false;

    let lastRenderAt = 0;
    let lastPhysicsAt = 0;
    let lastParticleAt = 0;
    let lastWaveActivityAt = 0;
    let lastCharMutateAt = 0;
    let animStartAt = 0;

    // Grid & physics state
    let gridCols = 0;
    let gridRows = 0;
    let stepX = 9;
    let stepY = 16;
    let cellW = 9;
    let cellH = 16;
    let curDpr = 1;
    let cssW = 0;
    let cssH = 0;
    let heightArr = null;
    let velArr = null;
    let glyphArr = null;
    let glyphCharsetKey = '';

    let hasActiveWave = false;
    let actMinC = 1;
    let actMaxC = 0;
    let actMinR = 1;
    let actMaxR = 0;

    // Offscreen 6 x 62 glyph atlas
    let atlasCanvas = null;
    let atlasKey = '';

    // Particle pools for stardust / rain / constellation
    let particlePoolKey = '';
    let poolW = 0;
    let poolH = 0;
    let stardustPool = [];
    let stardustSparks = [];
    let rainPool = [];
    let rainRipples = [];
    let constellationPool = [];

    // Fast xorshift32 PRNG
    let rngState = 0x6d2b79f5;
    function randFloat() {
      let x = rngState;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      rngState = x >>> 0;
      return (rngState & 0x0fffffff) / 0x10000000;
    }

    function isReducedMotionActive() {
      if (resolved.reducedMotion === 'on') return true;
      if (resolved.reducedMotion === 'off') return false;
      const attrOff = typeof document !== 'undefined' && document.documentElement
        && document.documentElement.getAttribute('data-ag-cs-motion') === 'off';
      return Boolean(prefersReducedMotion || attrOff);
    }

    function pickGlyphIndex() {
      const charset = resolved.charset || CHARSETS.alnum;
      const len = charset.length;
      if (len <= 0) return 0;
      if (resolved.charsetKey === 'alnum' && len > DIGIT_COUNT) {
        if (randFloat() < 0.30) {
          return Math.floor(randFloat() * DIGIT_COUNT);
        }
        return DIGIT_COUNT + (Math.floor(randFloat() * (len - DIGIT_COUNT)) % (len - DIGIT_COUNT));
      }
      return Math.floor(randFloat() * len) % len;
    }

    // Pointer skimmer & particle interaction tracking
    let prevPointerX = -9999;
    let prevPointerY = -9999;
    let prevPointerAt = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerVx = 0;
    let pointerVy = 0;
    let pointerInside = false;
    let lastPointerAt = 0;

    function resetPointerTracking() {
      prevPointerX = -9999;
      prevPointerY = -9999;
      prevPointerAt = 0;
      pointerX = -9999;
      pointerY = -9999;
      pointerVx = 0;
      pointerVy = 0;
      pointerInside = false;
      lastPointerAt = 0;
    }

    function getInteractiveReveal(now) {
      if (!resolved.pointerEnabled || pointerX <= -9000 || lastPointerAt <= 0) return 0;
      const idleMs = Math.max(0, now - lastPointerAt);
      if (idleMs >= INTERACTIVE_FADE_MS) return 0;
      return smoothstep01(1 - idleMs / INTERACTIVE_FADE_MS);
    }

    function resetParticlePools() {
      particlePoolKey = '';
      poolW = 0;
      poolH = 0;
      stardustPool = [];
      stardustSparks = [];
      rainPool = [];
      rainRipples = [];
      constellationPool = [];
    }

    function hasPoolSizeChangedSignificantly() {
      if (poolW <= 0 || poolH <= 0) return true;
      return Math.abs(cssW - poolW) / poolW > 0.2 || Math.abs(cssH - poolH) / poolH > 0.2;
    }

    function isEnvironmentPaused() {
      if (!resolved.enabled) return true;
      if (typeof document === 'undefined') return true;
      if (document.hidden) return true;
      if (document.body) {
        if (
          document.body.getAttribute('data-has-browser-hole') === 'true' ||
          document.body.getAttribute('data-has-drawer-browser-hole') === 'true'
        ) {
          return true;
        }
      }
      return false;
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function clearDomTimer() {
      if (domCheckTimer !== null) {
        clearTimeout(domCheckTimer);
        domCheckTimer = null;
      }
    }

    function releaseBuffers() {
      heightArr = null;
      velArr = null;
      glyphArr = null;
      glyphCharsetKey = '';
      gridCols = 0;
      gridRows = 0;
      hasActiveWave = false;
    }

    function releaseAtlas() {
      if (atlasCanvas) {
        atlasCanvas.width = 0;
        atlasCanvas.height = 0;
        atlasCanvas = null;
      }
      atlasKey = '';
    }

    function releaseCanvasMemory() {
      if (canvasEl) {
        canvasEl.width = 0;
        canvasEl.height = 0;
      }
      releaseAtlas();
      releaseBuffers();
      resetParticlePools();
      lastParticleAt = 0;
    }

    function restoreSeatState() {
      if (!seatEl) return;
      const auraPresent = !!(typeof seatEl.querySelector === 'function' && seatEl.querySelector('.agy-guise-aura-host'));
      if (addedSeatAttr && !auraPresent && typeof seatEl.removeAttribute === 'function') {
        try { seatEl.removeAttribute(SEAT_ATTR); } catch {}
      }
      if (savedSeatPosition && savedSeatPosition.touched && !auraPresent && seatEl.style) {
        if (savedSeatPosition.value) {
          seatEl.style.setProperty('position', savedSeatPosition.value, savedSeatPosition.priority);
        } else {
          seatEl.style.removeProperty('position');
        }
      }
      addedSeatAttr = false;
      savedSeatPosition = null;
    }

    function clearHost() {
      stopLoop();
      if (resizeObserver) resizeObserver.disconnect();
      releaseCanvasMemory();
      if (hostEl && hostEl.parentNode) {
        hostEl.parentNode.removeChild(hostEl);
      }
      restoreSeatState();
      hostEl = null;
      canvasEl = null;
      ctx = null;
      seatEl = null;
      viewEl = null;
      currentSurface = null;
      resetPointerTracking();
    }

    function ensureCanvasGeometry() {
      if (!hostEl || !canvasEl || !currentSurface) return false;
      const rect = typeof hostEl.getBoundingClientRect === 'function' ? hostEl.getBoundingClientRect() : null;
      const w = rect ? Math.floor(rect.width) : 0;
      const h = rect ? Math.floor(rect.height) : 0;
      if (w <= 0 || h <= 0) return false;

      const spec = SURFACE_GRID[currentSurface] || SURFACE_GRID.conv;
      const rawDpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const dpr = Math.max(1, Math.min(spec.maxDpr, rawDpr));

      const pxW = Math.max(1, Math.round(w * dpr));
      const pxH = Math.max(1, Math.round(h * dpr));
      if (canvasEl.width !== pxW || canvasEl.height !== pxH) {
        canvasEl.width = pxW;
        canvasEl.height = pxH;
      }

      cssW = w;
      cssH = h;
      curDpr = dpr;
      return true;
    }

    function ensureAtlas() {
      if (typeof document === 'undefined') return null;
      const charset = resolved.charset || CHARSETS.alnum;
      const charCount = charset.length;
      const densitySpec = RIPPLE_DENSITY_SPECS[resolved.density] || RIPPLE_DENSITY_SPECS.normal;
      const fontPx = Math.max(8, Math.round(densitySpec.fontPx * curDpr));
      const key = `${resolved.toneKey}:${resolved.customAccent}:${resolved.charsetKey}:${resolved.isLight ? 'L' : 'D'}:${cellW}x${cellH}:f${fontPx}:${curDpr.toFixed(2)}`;
      if (atlasCanvas && atlasKey === key) return atlasCanvas;

      if (!atlasCanvas) atlasCanvas = document.createElement('canvas');
      atlasCanvas.width = cellW * charCount;
      atlasCanvas.height = cellH * 6;

      const actx = atlasCanvas.getContext('2d');
      if (!actx) return null;

      actx.setTransform(1, 0, 0, 1, 0, 0);
      actx.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);
      actx.font = `500 ${fontPx}px "JetBrains Mono", "Cascadia Code", Consolas, monospace`;
      actx.textAlign = 'center';
      actx.textBaseline = 'middle';

      const pal = resolved.palette;
      const cxOff = cellW * 0.5;
      const cyOff = cellH * 0.52;
      for (let row = 0; row < 6; row += 1) {
        actx.fillStyle = rgbaStr(pal[row], 1);
        const y = row * cellH + cyOff;
        for (let col = 0; col < charCount; col += 1) {
          actx.fillText(charset[col], col * cellW + cxOff, y);
        }
      }

      atlasKey = key;
      return atlasCanvas;
    }

    function ensureGridGeometry() {
      if (!ensureCanvasGeometry()) return false;

      const spec = SURFACE_GRID[currentSurface] || SURFACE_GRID.conv;
      const densitySpec = RIPPLE_DENSITY_SPECS[resolved.density] || RIPPLE_DENSITY_SPECS.normal;
      const nextStepX = Math.max(5, Math.round(spec.stepX * densitySpec.stepMult));
      const nextStepY = Math.max(9, Math.round(spec.stepY * densitySpec.stepMult));
      const nextCellW = Math.max(4, Math.round(nextStepX * curDpr));
      const nextCellH = Math.max(8, Math.round(nextStepY * curDpr));
      const cols = Math.max(2, Math.floor(cssW / nextStepX));
      const rows = Math.max(2, Math.floor(cssH / nextStepY));

      stepX = nextStepX;
      stepY = nextStepY;
      cellW = nextCellW;
      cellH = nextCellH;

      const total = cols * rows;
      if (cols !== gridCols || rows !== gridRows || !heightArr || !velArr || !glyphArr || glyphArr.length !== total) {
        gridCols = cols;
        gridRows = rows;
        heightArr = new Float32Array(total);
        velArr = new Float32Array(total);
        glyphArr = new Uint8Array(total);
        for (let i = 0; i < total; i += 1) {
          glyphArr[i] = pickGlyphIndex();
        }
        glyphCharsetKey = resolved.charsetKey;
        hasActiveWave = false;
        actMinC = 1;
        actMaxC = 0;
        actMinR = 1;
        actMaxR = 0;
      } else if (glyphCharsetKey !== resolved.charsetKey) {
        for (let i = 0; i < total; i += 1) {
          glyphArr[i] = pickGlyphIndex();
        }
        glyphCharsetKey = resolved.charsetKey;
      }

      return true;
    }

    function expandActiveBox(minC, maxC, minR, maxR) {
      const c0 = Math.max(1, minC);
      const c1 = Math.min(gridCols - 2, maxC);
      const r0 = Math.max(1, minR);
      const r1 = Math.min(gridRows - 2, maxR);
      if (c0 > c1 || r0 > r1) return;
      if (!hasActiveWave) {
        actMinC = c0;
        actMaxC = c1;
        actMinR = r0;
        actMaxR = r1;
        hasActiveWave = true;
      } else {
        if (c0 < actMinC) actMinC = c0;
        if (c1 > actMaxC) actMaxC = c1;
        if (r0 < actMinR) actMinR = r0;
        if (r1 > actMaxR) actMaxR = r1;
      }
    }

    function injectWave(cx, cy, radius, strength, now) {
      if (!heightArr || !velArr || gridCols < 4 || gridRows < 4) return;
      const rCeil = Math.ceil(radius);
      const cStart = Math.max(1, Math.floor(cx - rCeil));
      const cEnd = Math.min(gridCols - 2, Math.ceil(cx + rCeil));
      const rStart = Math.max(1, Math.floor(cy - rCeil));
      const rEnd = Math.min(gridRows - 2, Math.ceil(cy + rCeil));
      if (cStart > cEnd || rStart > rEnd) return;

      const invR2 = 1 / Math.max(0.5, radius * radius);
      for (let r = rStart; r <= rEnd; r += 1) {
        const dy = r - cy;
        const rowOff = r * gridCols;
        for (let c = cStart; c <= cEnd; c += 1) {
          const dx = c - cx;
          const d2 = dx * dx + dy * dy;
          if (d2 > radius * radius) continue;
          const falloff = Math.exp(-d2 * 2.1 * invR2);
          const idx = rowOff + c;
          heightArr[idx] = Math.max(-2.2, Math.min(2.2, heightArr[idx] + strength * falloff));
          velArr[idx] += strength * 0.14 * falloff;
        }
      }

      expandActiveBox(cStart - 2, cEnd + 2, rStart - 2, rEnd + 2);
      lastWaveActivityAt = now;
    }

    function stepPhysics() {
      if (!hasActiveWave || !heightArr || !velArr || gridCols < 4 || gridRows < 4) return;

      // Grow bounding box by 1 cell per step up to interior limits
      const minC = Math.max(1, actMinC - 1);
      const maxC = Math.min(gridCols - 2, actMaxC + 1);
      const minR = Math.max(1, actMinR - 1);
      const maxR = Math.min(gridRows - 2, actMaxR + 1);

      const cols = gridCols;
      const rows = gridRows;
      const speedSpec = RIPPLE_SPEED_SPECS[resolved.speed] || RIPPLE_SPEED_SPECS.normal;
      const c2 = Math.max(0.12, Math.min(0.235, speedSpec.c2));
      const baseDamp = 0.966;

      let maxAbs = 0;
      let nextMinC = maxC;
      let nextMaxC = minC;
      let nextMinR = maxR;
      let nextMaxR = minR;

      // Pass 1: compute velocity from 4-neighbor Laplacian
      for (let r = minR; r <= maxR; r += 1) {
        const rowOff = r * cols;
        const distY = Math.min(r, rows - 1 - r);
        const spongeY = distY < 4 ? 0.76 + 0.05 * distY : 1;
        for (let c = minC; c <= maxC; c += 1) {
          const idx = rowOff + c;
          const lap =
            heightArr[idx - 1] +
            heightArr[idx + 1] +
            heightArr[idx - cols] +
            heightArr[idx + cols] -
            4 * heightArr[idx];
          const distX = Math.min(c, cols - 1 - c);
          const spongeX = distX < 4 ? 0.76 + 0.05 * distX : 1;
          velArr[idx] = (velArr[idx] + c2 * lap) * baseDamp * spongeX * spongeY;
        }
      }

      // Pass 2: integrate height & tighten active bbox
      for (let r = minR; r <= maxR; r += 1) {
        const rowOff = r * cols;
        for (let c = minC; c <= maxC; c += 1) {
          const idx = rowOff + c;
          const nextH = heightArr[idx] + velArr[idx];
          heightArr[idx] = nextH;
          const energy = Math.abs(nextH) + Math.abs(velArr[idx]) * 1.4;
          if (energy > maxAbs) maxAbs = energy;
          if (energy > 0.004) {
            if (c < nextMinC) nextMinC = c;
            if (c > nextMaxC) nextMaxC = c;
            if (r < nextMinR) nextMinR = r;
            if (r > nextMaxR) nextMaxR = r;
          }
        }
      }

      if (maxAbs < 0.003 || nextMinC > nextMaxC || nextMinR > nextMaxR) {
        for (let r = minR; r <= maxR; r += 1) {
          const rowOff = r * cols;
          for (let c = minC; c <= maxC; c += 1) {
            heightArr[rowOff + c] = 0;
            velArr[rowOff + c] = 0;
          }
        }
        hasActiveWave = false;
        actMinC = 1;
        actMaxC = 0;
        actMinR = 1;
        actMaxR = 0;
      } else {
        actMinC = nextMinC;
        actMaxC = nextMaxC;
        actMinR = nextMinR;
        actMaxR = nextMaxR;
      }
    }

    function mutateGlyphs(now) {
      if (!glyphArr || glyphArr.length === 0) return;
      const dtSec = lastCharMutateAt ? Math.min(0.25, Math.max(0.01, (now - lastCharMutateAt) / 1000)) : 0.04;
      lastCharMutateAt = now;
      const total = glyphArr.length;
      const speedSpec = RIPPLE_SPEED_SPECS[resolved.speed] || RIPPLE_SPEED_SPECS.normal;
      const count = Math.max(1, Math.round(total * 1.5 * dtSec * speedSpec.mutateMult));
      for (let i = 0; i < count; i += 1) {
        const idx = Math.floor(randFloat() * total);
        glyphArr[idx] = pickGlyphIndex();
      }
    }

    function renderRippleFrame(now) {
      if (!ensureGridGeometry()) return;
      const atlas = ensureAtlas();
      if (!atlas) return;

      const cols = gridCols;
      const rows = gridRows;
      const timeSec = (now - animStartAt) / 1000;

      // 3 drifting nebula lobes (periods: 8.4s / 10.8s / 12.8s)
      const w0 = (Math.PI * 2) / 8.4;
      const w1 = (Math.PI * 2) / 10.8;
      const w2 = (Math.PI * 2) / 12.8;

      const l0x = 0.28 + 0.16 * Math.cos(w0 * timeSec);
      const l0y = 0.34 + 0.18 * Math.sin(w0 * timeSec * 0.85 + 0.5);
      const l1x = 0.72 + 0.16 * Math.sin(w1 * timeSec + 1.9);
      const l1y = 0.56 + 0.16 * Math.cos(w1 * timeSec * 0.9 + 0.7);
      const l2x = 0.48 + 0.18 * Math.cos(w2 * timeSec + 3.4);
      const l2y = 0.76 + 0.14 * Math.sin(w2 * timeSec * 0.85 + 2.2);

      const invRx0 = 1 / 0.29;
      const invRy0 = 1 / 0.25;
      const invRx1 = 1 / 0.31;
      const invRy1 = 1 / 0.27;
      const invRx2 = 1 / 0.27;
      const invRy2 = 1 / 0.23;

      const idlePeak = resolved.interactiveOnly ? 0 : (resolved.isLight ? 0.24 : 0.22) * resolved.intensity;
      const maxWaveAlpha = (resolved.isLight ? 0.48 : 0.42) * resolved.intensity;
      const invCols = 1 / Math.max(1, cols - 1);
      const invRows = 1 / Math.max(1, rows - 1);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

      const waveActive = hasActiveWave;
      if (resolved.interactiveOnly && !waveActive) {
        return;
      }

      const cw = cellW;
      const ch = cellH;
      const sxMul = cw;
      const sy0 = 0;
      const sy1 = ch;
      const sy2 = ch * 2;
      const sy3 = ch * 3;
      const sy4 = ch * 4;
      const sy5 = ch * 5;
      const charCount = (resolved.charset || CHARSETS.alnum).length || 1;

      for (let r = 0; r < rows; r += 1) {
        const ny = r * invRows;
        const dy0 = (ny - l0y) * invRy0;
        const dy1 = (ny - l1y) * invRy1;
        const dy2 = (ny - l2y) * invRy2;
        const dy02 = dy0 * dy0;
        const dy12 = dy1 * dy1;
        const dy22 = dy2 * dy2;

        // Soft edge fade near top/bottom
        const edgeY = Math.min(1, Math.min(ny * 5, (1 - ny) * 5));
        const rowOff = r * cols;
        const dstY = r * ch;

        for (let c = 0; c < cols; c += 1) {
          const nx = c * invCols;
          const dx0 = (nx - l0x) * invRx0;
          const dx1 = (nx - l1x) * invRx1;
          const dx2 = (nx - l2x) * invRx2;

          const d0 = dx0 * dx0 + dy02;
          const d1 = dx1 * dx1 + dy12;
          const d2 = dx2 * dx2 + dy22;

          const g0 = d0 < 3.2 ? Math.exp(-d0 * 1.45) : 0;
          const g1 = d1 < 3.2 ? Math.exp(-d1 * 1.45) : 0;
          const g2 = d2 < 3.2 ? Math.exp(-d2 * 1.45) : 0;

          const nebSum = g0 * 0.92 + g1 * 0.88 + g2 * 0.80;
          const edgeX = Math.min(1, Math.min(nx * 6, (1 - nx) * 6));
          let alpha = idlePeak * (0.22 + nebSum * 0.78) * edgeX * edgeY;

          let colorSy = sy0;
          if (g0 >= g1 && g0 >= g2 && g0 > 0.24) colorSy = sy1;
          else if (g1 >= g0 && g1 >= g2 && g1 > 0.24) colorSy = sy2;
          else if (g2 > 0.24) colorSy = sy3;

          if (waveActive && r > 0 && r < rows - 1 && c > 0 && c < cols - 1) {
            const idx = rowOff + c;
            const hVal = heightArr[idx];
            const hAbs = Math.abs(hVal);
            if (hAbs > 0.01) {
              const gx = (heightArr[idx + 1] - heightArr[idx - 1]) * 0.5;
              const gy = (heightArr[idx + cols] - heightArr[idx - cols]) * 0.5;
              const slope = Math.hypot(gx, gy);
              const waveEnergy = clamp01(hAbs * 1.35 + slope * 1.65);

              alpha = Math.min(maxWaveAlpha, alpha + waveEnergy * maxWaveAlpha * 0.86);

              if (waveEnergy > 0.14) {
                if (hVal > 0.42 && slope < 0.18) {
                  colorSy = sy5; // Peak crest shimmer
                } else {
                  // Slope-based 4-stop prism dispersion: Cobalt / Violet / Coral / Amber
                  const angle = Math.atan2(gy, gx);
                  const phase = ((angle / (Math.PI * 2)) + 1 + (hVal >= 0 ? 0 : 0.25)) % 1;
                  if (phase < 0.25) colorSy = sy1;
                  else if (phase < 0.50) colorSy = sy2;
                  else if (phase < 0.75) colorSy = sy3;
                  else colorSy = sy4;
                }
              }
            }
          }

          if (alpha < 0.008) continue;

          const glyph = glyphArr[rowOff + c] % charCount;
          ctx.globalAlpha = alpha;
          ctx.drawImage(atlas, glyph * sxMul, colorSy, cw, ch, c * cw, dstY, cw, ch);
        }
      }
      ctx.globalAlpha = 1;
    }

    function getAreaScale() {
      const area = Math.max(1, cssW * cssH);
      return Math.max(0.45, Math.min(1.6, Math.sqrt(area / 960000)));
    }

    function ensureStardustPool() {
      const key = `stardust:${resolved.density}`;
      const targetCount = Math.max(10, Math.round((STARDUST_COUNTS[resolved.density] || 64) * getAreaScale()));
      if (particlePoolKey !== key || stardustPool.length === 0 || hasPoolSizeChangedSignificantly()) {
        stardustPool = [];
        for (let i = 0; i < targetCount; i += 1) {
          const angle = randFloat() * Math.PI * 2;
          const drift = 7 + randFloat() * 12;
          stardustPool.push({
            x: randFloat() * cssW,
            y: randFloat() * cssH,
            vx: Math.cos(angle) * drift,
            vy: Math.sin(angle) * drift,
            r: 1.0 + randFloat() * 1.6,
            colorIdx: randFloat() < 0.1 ? 5 : (1 + Math.floor(randFloat() * 4)),
            phase: randFloat() * Math.PI * 2,
            twinkleSpeed: 0.9 + randFloat() * 1.4,
            alphaFactor: randFloat(),
            boost: 0,
          });
        }
        particlePoolKey = key;
        if (cssW > 0 && cssH > 0) {
          poolW = cssW;
          poolH = cssH;
        }
      } else if (stardustPool.length !== targetCount) {
        while (stardustPool.length < targetCount) {
          const angle = randFloat() * Math.PI * 2;
          const drift = 7 + randFloat() * 12;
          stardustPool.push({
            x: randFloat() * cssW,
            y: randFloat() * cssH,
            vx: Math.cos(angle) * drift,
            vy: Math.sin(angle) * drift,
            r: 1.0 + randFloat() * 1.6,
            colorIdx: randFloat() < 0.1 ? 5 : (1 + Math.floor(randFloat() * 4)),
            phase: randFloat() * Math.PI * 2,
            twinkleSpeed: 0.9 + randFloat() * 1.4,
            alphaFactor: randFloat(),
            boost: 0,
          });
        }
        if (stardustPool.length > targetCount) {
          stardustPool.length = targetCount;
        }
      }
    }

    function spawnStardustSparks(lx, ly) {
      const count = 8 + Math.floor(randFloat() * 5);
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + (randFloat() - 0.5) * 0.45;
        const speed = 42 + randFloat() * 88;
        stardustSparks.push({
          x: lx,
          y: ly,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 1.1 + randFloat() * 1.5,
          colorIdx: randFloat() < 0.28 ? 5 : (1 + Math.floor(randFloat() * 4)),
          life: 0,
          maxLife: 0.65 + randFloat() * 0.5,
        });
      }
      if (stardustSparks.length > 72) {
        stardustSparks.splice(0, stardustSparks.length - 72);
      }
    }

    function stepStardust(dtSec) {
      if (cssW <= 0 || cssH <= 0) return;
      ensureStardustPool();
      const speedMult = STARDUST_SPEEDS[resolved.speed] || 1.0;
      const pad = 12;
      const damp = Math.exp(-3.2 * dtSec);

      for (let i = 0; i < stardustPool.length; i += 1) {
        const p = stardustPool[i];
        p.x += p.vx * speedMult * dtSec;
        p.y += p.vy * speedMult * dtSec;
        p.boost *= damp;

        if (resolved.pointerEnabled && pointerInside && pointerX > -9000) {
          const dx = p.x - pointerX;
          const dy = p.y - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 115 && dist > 0.5) {
            const prox = 1 - dist / 115;
            const push = prox * 28 * dtSec;
            p.x += (dx / dist) * push + pointerVx * prox * 0.04 * dtSec;
            p.y += (dy / dist) * push + pointerVy * prox * 0.04 * dtSec;
            p.boost = Math.max(p.boost, prox);
          }
        }

        if (p.x < -pad) p.x = cssW + pad;
        else if (p.x > cssW + pad) p.x = -pad;
        if (p.y < -pad) p.y = cssH + pad;
        else if (p.y > cssH + pad) p.y = -pad;
      }

      const sparkDrag = Math.exp(-2.8 * dtSec);
      for (let i = stardustSparks.length - 1; i >= 0; i -= 1) {
        const sp = stardustSparks[i];
        sp.life += dtSec;
        if (sp.life >= sp.maxLife) {
          stardustSparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dtSec;
        sp.y += sp.vy * dtSec;
        sp.vx *= sparkDrag;
        sp.vy *= sparkDrag;
      }
    }

    function renderStardustFrame(now) {
      if (!ensureCanvasGeometry()) return;
      ensureStardustPool();

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

      const reveal = resolved.interactiveOnly ? getInteractiveReveal(now) : 1;
      if (resolved.interactiveOnly && reveal <= 0.005 && stardustSparks.length === 0) {
        return;
      }

      const dpr = curDpr;
      const pal = resolved.palette;
      const timeSec = (now - animStartAt) / 1000;
      const minA = resolved.isLight ? 0.24 : 0.20;
      const maxA = resolved.isLight ? 0.66 : 0.60;
      const intensity = resolved.intensity;

      if (!resolved.interactiveOnly || reveal > 0.005) {
        for (let i = 0; i < stardustPool.length; i += 1) {
          const p = stardustPool[i];
          let spot = 1;
          if (resolved.interactiveOnly) {
            const d = Math.hypot(p.x - pointerX, p.y - pointerY);
            if (d >= STARDUST_REVEAL_RADIUS) continue;
            spot = smoothstep01(1 - d / STARDUST_REVEAL_RADIUS) * reveal;
            if (spot <= 0.01) continue;
          }

          const twinkle = 0.62 + 0.38 * Math.sin(timeSec * p.twinkleSpeed + p.phase);
          const baseAlpha = (minA + (maxA - minA) * p.alphaFactor) * twinkle;
          const alpha = Math.min(0.85, (baseAlpha + p.boost * 0.22) * intensity) * spot;
          if (alpha <= 0.01) continue;

          const rgb = pal[p.colorIdx] || pal[1];
          const px = p.x * dpr;
          const py = p.y * dpr;
          const pr = p.r * dpr;

          ctx.fillStyle = rgbaStr(rgb, 1);
          ctx.globalAlpha = alpha * 0.22;
          ctx.beginPath();
          ctx.arc(px, py, pr * 2.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();

          if (p.r > 1.7 || p.boost > 0.25) {
            ctx.fillStyle = rgbaStr(pal[5], 1);
            ctx.globalAlpha = Math.min(0.9, alpha * 0.65);
            ctx.beginPath();
            ctx.arc(px, py, pr * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      for (let i = 0; i < stardustSparks.length; i += 1) {
        const sp = stardustSparks[i];
        const t = 1 - sp.life / sp.maxLife;
        const alpha = Math.min(0.9, 0.72 * intensity * t * t);
        if (alpha <= 0.01) continue;
        const px = sp.x * dpr;
        const py = sp.y * dpr;
        const pr = sp.r * (0.55 + 0.45 * t) * dpr;
        const rgb = pal[sp.colorIdx] || pal[5];

        ctx.fillStyle = rgbaStr(rgb, 1);
        ctx.globalAlpha = alpha * 0.24;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    }

    function createRainDrop(startRandomY) {
      const angle = (11 + randFloat() * 2) * (Math.PI / 180);
      const len = 28 + randFloat() * 36;
      const spreadW = cssW + cssH * 0.25;
      return {
        x: randFloat() * spreadW,
        y: startRandomY ? randFloat() * (cssH + len) - len : -len - randFloat() * 40,
        len,
        baseSpeed: 215 + randFloat() * 145,
        angle,
        colorIdx: randFloat() < 0.14 ? 5 : (1 + Math.floor(randFloat() * 4)),
        alpha: 0.24 + randFloat() * 0.28,
        deflectX: 0,
        shimmer: 0,
      };
    }

    function ensureRainPool() {
      const key = `rain:${resolved.density}`;
      const widthScale = Math.max(0.55, Math.min(1.45, cssW / 1100));
      const targetCount = Math.max(10, Math.round((RAIN_COUNTS[resolved.density] || 54) * widthScale));
      if (particlePoolKey !== key || rainPool.length === 0 || hasPoolSizeChangedSignificantly()) {
        rainPool = [];
        for (let i = 0; i < targetCount; i += 1) {
          rainPool.push(createRainDrop(true));
        }
        particlePoolKey = key;
        if (cssW > 0 && cssH > 0) {
          poolW = cssW;
          poolH = cssH;
        }
      } else if (rainPool.length !== targetCount) {
        while (rainPool.length < targetCount) {
          rainPool.push(createRainDrop(true));
        }
        if (rainPool.length > targetCount) {
          rainPool.length = targetCount;
        }
      }
    }

    function spawnRainRipple(x, y, isClick) {
      if (!isClick && rainRipples.length >= 16) return;
      rainRipples.push({
        x,
        y,
        r: isClick ? 4 : 2,
        maxR: isClick ? (44 + randFloat() * 16) : (10 + randFloat() * 8),
        life: 0,
        maxLife: isClick ? 0.72 : (0.42 + randFloat() * 0.22),
        colorIdx: isClick ? 5 : (1 + Math.floor(randFloat() * 4)),
        isClick,
      });
      if (rainRipples.length > 36) {
        rainRipples.splice(0, rainRipples.length - 36);
      }
    }

    function stepRain(dtSec) {
      if (cssW <= 0 || cssH <= 0) return;
      ensureRainPool();
      const speedMult = RAIN_SPEEDS[resolved.speed] || 1.0;
      const damp = Math.exp(-5.0 * dtSec);

      for (let i = 0; i < rainPool.length; i += 1) {
        const d = rainPool[i];
        const v = d.baseSpeed * speedMult;
        const ux = -Math.sin(d.angle);
        const uy = Math.cos(d.angle);

        d.x += ux * v * dtSec;
        d.y += uy * v * dtSec;
        d.deflectX *= damp;
        d.shimmer *= damp;

        if (resolved.pointerEnabled && pointerInside && pointerX > -9000) {
          const dx = (d.x + d.deflectX) - pointerX;
          const dy = d.y - pointerY;
          const dist = Math.hypot(dx, dy);
          if (dist < 90 && dist > 0.5) {
            const prox = 1 - dist / 90;
            const sign = dx >= 0 ? 1 : -1;
            d.deflectX += sign * prox * 54 * dtSec;
            d.shimmer = Math.max(d.shimmer, prox);
          }
        }

        if (d.y - d.len > cssH || d.x + d.deflectX < -40) {
          if (!resolved.interactiveOnly && d.y > cssH * 0.72 && d.x >= 0 && d.x <= cssW && randFloat() < 0.18) {
            spawnRainRipple(d.x + d.deflectX, Math.min(cssH - 6, d.y), false);
          }
          const next = createRainDrop(false);
          rainPool[i] = next;
        }
      }

      for (let i = rainRipples.length - 1; i >= 0; i -= 1) {
        const rp = rainRipples[i];
        rp.life += dtSec;
        if (rp.life >= rp.maxLife) {
          rainRipples.splice(i, 1);
          continue;
        }
        const t = rp.life / rp.maxLife;
        rp.r = 2 + (rp.maxR - 2) * (1 - (1 - t) * (1 - t));
      }
    }

    function renderRainFrame(now) {
      if (!ensureCanvasGeometry()) return;
      ensureRainPool();

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

      const reveal = resolved.interactiveOnly ? getInteractiveReveal(now) : 1;
      let hasClickRipple = false;
      for (let i = 0; i < rainRipples.length; i += 1) {
        if (rainRipples[i].isClick) {
          hasClickRipple = true;
          break;
        }
      }
      if (resolved.interactiveOnly && reveal <= 0.005 && !hasClickRipple) {
        return;
      }

      const dpr = curDpr;
      const pal = resolved.palette;
      const intensity = resolved.intensity;
      const lightBoost = resolved.isLight ? 1.15 : 1.0;

      ctx.lineWidth = Math.max(1, 1 * dpr);
      ctx.lineCap = 'round';

      if (!resolved.interactiveOnly || reveal > 0.005) {
        for (let i = 0; i < rainPool.length; i += 1) {
          const d = rainPool[i];
          const hxCss = d.x + d.deflectX;
          const hyCss = d.y;
          const ux = -Math.sin(d.angle);
          const uy = Math.cos(d.angle);
          const txCss = hxCss - ux * d.len;
          const tyCss = hyCss - uy * d.len;

          let spot = 1;
          if (resolved.interactiveOnly) {
            const mx = (hxCss + txCss) * 0.5;
            const my = (hyCss + tyCss) * 0.5;
            const dist = Math.hypot(mx - pointerX, my - pointerY);
            if (dist >= RAIN_REVEAL_RADIUS) continue;
            spot = smoothstep01(1 - dist / RAIN_REVEAL_RADIUS) * reveal;
            if (spot <= 0.01) continue;
          }

          const headAlpha = Math.min(0.78, (d.alpha + d.shimmer * 0.28) * intensity * lightBoost) * spot;
          if (headAlpha <= 0.01) continue;

          const hx = hxCss * dpr;
          const hy = hyCss * dpr;
          const tx = txCss * dpr;
          const ty = tyCss * dpr;
          const rgb = pal[d.shimmer > 0.35 ? 5 : d.colorIdx] || pal[1];

          if (typeof ctx.createLinearGradient === 'function') {
            const grad = ctx.createLinearGradient(tx, ty, hx, hy);
            grad.addColorStop(0, rgbaStr(rgb, 0));
            grad.addColorStop(0.65, rgbaStr(rgb, headAlpha * 0.45));
            grad.addColorStop(1, rgbaStr(rgb, headAlpha));
            ctx.strokeStyle = grad;
          } else {
            ctx.strokeStyle = rgbaStr(rgb, headAlpha);
          }

          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(hx, hy);
          ctx.stroke();
        }
      }

      for (let i = 0; i < rainRipples.length; i += 1) {
        const rp = rainRipples[i];
        if (resolved.interactiveOnly && !rp.isClick) continue;
        const fade = 1 - rp.life / rp.maxLife;
        const alpha = Math.min(0.68, (rp.isClick ? 0.44 : 0.24) * intensity * lightBoost * fade * fade);
        if (alpha <= 0.01) continue;

        const rgb = pal[rp.colorIdx] || pal[5];
        ctx.strokeStyle = rgbaStr(rgb, alpha);
        ctx.lineWidth = (rp.isClick ? 1.25 : 0.9) * dpr;
        ctx.beginPath();
        if (typeof ctx.ellipse === 'function') {
          ctx.ellipse(rp.x * dpr, rp.y * dpr, rp.r * dpr, rp.r * (rp.isClick ? 0.56 : 0.42) * dpr, 0, 0, Math.PI * 2);
        } else {
          ctx.arc(rp.x * dpr, rp.y * dpr, rp.r * dpr, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function createConstellationNode() {
      const angle = randFloat() * Math.PI * 2;
      const spd = 10 + randFloat() * 15;
      const margin = 12;
      const spanW = Math.max(10, cssW - margin * 2);
      const spanH = Math.max(10, cssH - margin * 2);
      return {
        x: margin + randFloat() * spanW,
        y: margin + randFloat() * spanH,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        r: 1.2 + randFloat() * 1.0,
        colorIdx: 1 + Math.floor(randFloat() * 4),
        phase: randFloat() * Math.PI * 2,
        pulse: 0,
      };
    }

    function ensureConstellationPool() {
      const key = `constellation:${resolved.density}`;
      const targetCount = Math.max(8, Math.round((CONSTELLATION_COUNTS[resolved.density] || 44) * getAreaScale()));
      if (particlePoolKey !== key || constellationPool.length === 0 || hasPoolSizeChangedSignificantly()) {
        constellationPool = [];
        for (let i = 0; i < targetCount; i += 1) {
          constellationPool.push(createConstellationNode());
        }
        particlePoolKey = key;
        if (cssW > 0 && cssH > 0) {
          poolW = cssW;
          poolH = cssH;
        }
      } else if (constellationPool.length !== targetCount) {
        while (constellationPool.length < targetCount) {
          constellationPool.push(createConstellationNode());
        }
        if (constellationPool.length > targetCount) {
          constellationPool.length = targetCount;
        }
      }
    }

    function pulseConstellationNodes(lx, ly) {
      ensureConstellationPool();
      const radius = 165;
      for (let i = 0; i < constellationPool.length; i += 1) {
        const n = constellationPool[i];
        const dx = n.x - lx;
        const dy = n.y - ly;
        const dist = Math.hypot(dx, dy);
        if (dist < radius && dist > 0.5) {
          const falloff = 1 - dist / radius;
          n.x += (dx / dist) * falloff * 18;
          n.y += (dy / dist) * falloff * 18;
          n.pulse = Math.max(n.pulse, falloff);
        }
      }
    }

    function stepConstellation(dtSec) {
      if (cssW <= 0 || cssH <= 0) return;
      ensureConstellationPool();
      const speedMult = CONSTELLATION_SPEEDS[resolved.speed] || 1.0;
      const margin = 8;
      const maxX = Math.max(margin + 2, cssW - margin);
      const maxY = Math.max(margin + 2, cssH - margin);
      const pulseDamp = Math.exp(-3.0 * dtSec);

      for (let i = 0; i < constellationPool.length; i += 1) {
        const n = constellationPool[i];
        n.x += n.vx * speedMult * dtSec;
        n.y += n.vy * speedMult * dtSec;
        n.pulse *= pulseDamp;

        if (resolved.pointerEnabled && pointerInside && pointerX > -9000) {
          const dx = pointerX - n.x;
          const dy = pointerY - n.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 145 && dist > 12) {
            const pull = (1 - dist / 145) * 14 * dtSec;
            n.x += (dx / dist) * pull;
            n.y += (dy / dist) * pull;
          }
        }

        if (n.x < margin) {
          n.x = margin;
          n.vx = Math.abs(n.vx);
        } else if (n.x > maxX) {
          n.x = maxX;
          n.vx = -Math.abs(n.vx);
        }
        if (n.y < margin) {
          n.y = margin;
          n.vy = Math.abs(n.vy);
        } else if (n.y > maxY) {
          n.y = maxY;
          n.vy = -Math.abs(n.vy);
        }
      }
    }

    function renderConstellationFrame(now) {
      if (!ensureCanvasGeometry()) return;
      ensureConstellationPool();

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

      const reveal = resolved.interactiveOnly ? getInteractiveReveal(now) : 1;
      if (resolved.interactiveOnly && reveal <= 0.005) {
        return;
      }

      const dpr = curDpr;
      const pal = resolved.palette;
      const timeSec = (now - animStartAt) / 1000;
      const intensity = resolved.intensity;
      const linkDist = CONSTELLATION_LINK_DIST[resolved.density] || 120;
      const linkDist2 = linkDist * linkDist;
      const baseLinkAlpha = (resolved.isLight ? 0.34 : 0.30) * intensity;
      const baseNodeAlpha = (resolved.isLight ? 0.50 : 0.46) * intensity;

      const count = constellationPool.length;
      const visArr = new Float32Array(count);
      const distPtrArr = new Float32Array(count);

      for (let i = 0; i < count; i += 1) {
        const n = constellationPool[i];
        const dp = resolved.pointerEnabled && pointerX > -9000 ? Math.hypot(n.x - pointerX, n.y - pointerY) : 99999;
        distPtrArr[i] = dp;
        if (resolved.interactiveOnly) {
          visArr[i] = dp < CONSTELLATION_REVEAL_RADIUS
            ? smoothstep01(1 - dp / CONSTELLATION_REVEAL_RADIUS) * reveal
            : 0;
        } else {
          visArr[i] = 1;
        }
      }

      ctx.lineWidth = Math.max(0.6, 0.75 * dpr);
      for (let i = 0; i < count; i += 1) {
        if (visArr[i] <= 0.01) continue;
        const a = constellationPool[i];
        const ax = a.x * dpr;
        const ay = a.y * dpr;
        for (let j = i + 1; j < count; j += 1) {
          if (visArr[j] <= 0.01) continue;
          const b = constellationPool[j];
          const dx = a.x - b.x;
          if (dx > linkDist || dx < -linkDist) continue;
          const dy = a.y - b.y;
          if (dy > linkDist || dy < -linkDist) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= linkDist2) continue;

          const dist = Math.sqrt(d2);
          const fade = 1 - dist / linkDist;
          const vis = Math.min(visArr[i], visArr[j]);
          const alpha = Math.min(0.65, fade * baseLinkAlpha * vis);
          if (alpha <= 0.008) continue;

          ctx.strokeStyle = rgbaStr(pal[a.colorIdx] || pal[1], alpha);
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(b.x * dpr, b.y * dpr);
          ctx.stroke();
        }
      }

      if (resolved.pointerEnabled && pointerInside && pointerX > -9000) {
        const pLinkDist = linkDist * 1.15;
        const pxCss = pointerX;
        const pyCss = pointerY;
        const px = pxCss * dpr;
        const py = pyCss * dpr;
        for (let i = 0; i < count; i += 1) {
          if (visArr[i] <= 0.01) continue;
          const dp = distPtrArr[i];
          if (dp >= pLinkDist) continue;
          const n = constellationPool[i];
          const fade = 1 - dp / pLinkDist;
          const alpha = Math.min(0.7, fade * baseLinkAlpha * 1.3 * visArr[i] * (resolved.interactiveOnly ? reveal : 1));
          if (alpha <= 0.008) continue;

          ctx.strokeStyle = rgbaStr(pal[5] || pal[n.colorIdx], alpha);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(n.x * dpr, n.y * dpr);
          ctx.stroke();
        }
      }

      for (let i = 0; i < count; i += 1) {
        const vis = visArr[i];
        if (vis <= 0.01) continue;
        const n = constellationPool[i];
        const breathe = 0.74 + 0.26 * Math.sin(timeSec * 1.4 + n.phase);
        const alpha = Math.min(0.85, (baseNodeAlpha + n.pulse * 0.32 * intensity) * breathe * vis);
        if (alpha <= 0.01) continue;

        const nx = n.x * dpr;
        const ny = n.y * dpr;
        const nr = n.r * dpr;
        const rgb = pal[n.colorIdx] || pal[1];

        ctx.fillStyle = rgbaStr(rgb, 1);
        ctx.globalAlpha = alpha * 0.22;
        ctx.beginPath();
        ctx.arc(nx, ny, nr * 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(nx, ny, nr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function renderFrame(now) {
      if (!ctx || !canvasEl) return;
      if (resolved.style === 'stardust') {
        renderStardustFrame(now);
      } else if (resolved.style === 'rain') {
        renderRainFrame(now);
      } else if (resolved.style === 'constellation') {
        renderConstellationFrame(now);
      } else {
        renderRippleFrame(now);
      }
    }

    function tick(now) {
      rafId = null;
      if (!activated || !resolved.enabled || isEnvironmentPaused() || streamingPaused) {
        return;
      }

      if (isReducedMotionActive()) {
        renderFrame(now);
        return;
      }

      let targetInterval = ACTIVE_FRAME_MS;
      if (resolved.style === 'ripple') {
        const idleMs = now - lastWaveActivityAt;
        targetInterval = hasActiveWave
          ? ACTIVE_FRAME_MS
          : (resolved.level === 'subtle' && idleMs > SUBTLE_IDLE_DELAY_MS ? SUBTLE_IDLE_FRAME_MS : CALM_FRAME_MS);
      } else if (resolved.interactiveOnly && getInteractiveReveal(now) <= 0 && stardustSparks.length === 0 && rainRipples.length === 0) {
        targetInterval = SUBTLE_IDLE_FRAME_MS;
      }

      if (now - lastRenderAt >= targetInterval - 1) {
        lastRenderAt = now;
        if (resolved.style === 'ripple') {
          if (hasActiveWave && now - lastPhysicsAt >= 16) {
            lastPhysicsAt = now;
            stepPhysics();
          }
          mutateGlyphs(now);
        } else {
          const dtSec = lastParticleAt ? Math.min(0.08, Math.max(0.001, (now - lastParticleAt) / 1000)) : 0.033;
          lastParticleAt = now;
          if (resolved.style === 'stardust') stepStardust(dtSec);
          else if (resolved.style === 'rain') stepRain(dtSec);
          else if (resolved.style === 'constellation') stepConstellation(dtSec);
        }
        renderFrame(now);
      }

      rafId = requestAnimationFrame(tick);
    }

    function scheduleLoop(immediate) {
      if (!activated || !resolved.enabled || isEnvironmentPaused() || streamingPaused) return;
      if (isReducedMotionActive()) {
        stopLoop();
        renderFrame(performance.now());
        return;
      }
      if (immediate) {
        lastRenderAt = 0;
        lastParticleAt = 0;
      }
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function syncStreamingPause() {
      const nextPaused = hasVisibleStreaming();
      if (nextPaused === streamingPaused) return;
      streamingPaused = nextPaused;
      if (streamingPaused) {
        stopLoop();
      } else {
        lastParticleAt = 0;
        scheduleLoop(false);
      }
    }

    function rebindHost() {
      if (!activated || !resolved.enabled) return;
      const target = findTargetSurface(resolved.scope);
      if (!target) {
        if (hostEl) clearHost();
        return;
      }

      const nextSeatEl = target.surface === 'conv' ? (target.el.parentElement || target.el) : target.el;

      if (
        target.el === viewEl &&
        nextSeatEl === seatEl &&
        target.surface === currentSurface &&
        hostEl &&
        hostEl.parentNode === nextSeatEl
      ) {
        if (!isInOwnBackdropPrefix(nextSeatEl, hostEl)) {
          insertInBackdropSlot(nextSeatEl, hostEl);
        }
        if (currentSurface === 'conv' && typeof nextSeatEl.setAttribute === 'function') {
          if (nextSeatEl.getAttribute(SEAT_ATTR) !== '1') {
            nextSeatEl.setAttribute(SEAT_ATTR, '1');
            addedSeatAttr = true;
          }
        }
        return;
      }

      clearHost();

      viewEl = target.el;
      seatEl = nextSeatEl;
      currentSurface = target.surface;

      if (currentSurface === 'conv' && typeof seatEl.setAttribute === 'function') {
        if (seatEl.getAttribute(SEAT_ATTR) !== '1') {
          seatEl.setAttribute(SEAT_ATTR, '1');
          addedSeatAttr = true;
        } else {
          addedSeatAttr = false;
        }
      }

      try {
        const cs = window.getComputedStyle(seatEl);
        if (cs && cs.position === 'static') {
          savedSeatPosition = {
            touched: true,
            value: seatEl.style.getPropertyValue('position'),
            priority: seatEl.style.getPropertyPriority('position'),
          };
          seatEl.style.setProperty('position', 'relative');
        }
      } catch {}

      hostEl = document.createElement('div');
      hostEl.className = HOST_CLASS;
      hostEl.setAttribute('data-ripple-surface', currentSurface);
      hostEl.setAttribute(OWN_ATTR, '1');
      hostEl.setAttribute('aria-hidden', 'true');
      hostEl.style.position = 'absolute';
      hostEl.style.inset = '0';
      hostEl.style.pointerEvents = 'none';
      hostEl.style.zIndex = '0';
      hostEl.style.overflow = 'hidden';
      hostEl.style.background = 'transparent';

      canvasEl = document.createElement('canvas');
      canvasEl.setAttribute(OWN_ATTR, '1');
      canvasEl.style.display = 'block';
      canvasEl.style.width = '100%';
      canvasEl.style.height = '100%';
      canvasEl.style.pointerEvents = 'none';
      hostEl.appendChild(canvasEl);

      try { ctx = canvasEl.getContext('2d'); } catch { ctx = null; }

      insertInBackdropSlot(seatEl, hostEl);

      if (typeof ResizeObserver !== 'undefined') {
        if (!resizeObserver) {
          resizeObserver = new ResizeObserver(() => {
            if (activated && !isEnvironmentPaused() && !streamingPaused) {
              if (!isEnvironmentPaused()) {
        renderFrame(performance.now());
      }
      scheduleLoop(true);
            }
          });
        }
        resizeObserver.observe(hostEl);
      }

      if (!isEnvironmentPaused()) {
        renderFrame(performance.now());
      }
      scheduleLoop(true);
    }

    function runDebouncedDomCheck() {
      if (!activated || !resolved.enabled) return;
      if (isEnvironmentPaused()) return;
      rebindHost();
      syncStreamingPause();
    }

    function queueDomCheck() {
      if (!activated || !resolved.enabled) return;
      if (domCheckTimer !== null) return;
      domCheckTimer = setTimeout(() => {
        domCheckTimer = null;
        runDebouncedDomCheck();
      }, DOM_DEBOUNCE_MS);
    }

    function clientToLocal(clientX, clientY) {
      if (!hostEl) return null;
      const rect = typeof hostEl.getBoundingClientRect === 'function' ? hostEl.getBoundingClientRect() : null;
      if (!rect || rect.width <= 0 || rect.height <= 0) return null;
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      if (lx < 0 || ly < 0 || lx > rect.width || ly > rect.height) return null;
      return { lx, ly, width: rect.width, height: rect.height };
    }

    function clientToGrid(clientX, clientY) {
      if (!gridCols || !gridRows) return null;
      const local = clientToLocal(clientX, clientY);
      if (!local) return null;
      return {
        col: (local.lx / local.width) * (gridCols - 1),
        row: (local.ly / local.height) * (gridRows - 1),
        lx: local.lx,
        ly: local.ly,
      };
    }

    function isPointerTargetIgnored(tgt, selector) {
      if (!tgt || typeof tgt.closest !== 'function') return false;
      const matched = tgt.closest(selector);
      if (!matched) return false;
      // Never ignore if the matched ancestor wraps the active surface/seat itself (e.g. outer layout split).
      if (typeof matched.contains === 'function') {
        if ((seatEl && matched.contains(seatEl)) || (viewEl && matched.contains(viewEl))) {
          return false;
        }
      }
      return true;
    }

    function onPointerMove(e) {
      if (!resolved.pointerEnabled) {
        resetPointerTracking();
        return;
      }
      if (!activated || !resolved.enabled || isReducedMotionActive() || streamingPaused || isEnvironmentPaused()) return;
      const tgt = e && e.target;
      if (isPointerTargetIgnored(tgt, POINTER_IGNORE_SELECTOR)) {
        prevPointerX = -9999;
        prevPointerY = -9999;
        prevPointerAt = 0;
        pointerVx = 0;
        pointerVy = 0;
        pointerInside = false;
        return;
      }
      const local = clientToLocal(e.clientX, e.clientY);
      if (!local) {
        prevPointerX = -9999;
        prevPointerY = -9999;
        prevPointerAt = 0;
        pointerVx = 0;
        pointerVy = 0;
        pointerInside = false;
        return;
      }

      const now = performance.now();
      let shouldAdvancePrev = true;
      if (prevPointerX > -9000 && prevPointerAt > 0) {
        const dt = now - prevPointerAt;
        const dx = local.lx - prevPointerX;
        const dy = local.ly - prevPointerY;
        pointerVx = dt > 0 && dt < 240 ? (dx / dt) * 1000 : 0;
        pointerVy = dt > 0 && dt < 240 ? (dy / dt) * 1000 : 0;

        if (resolved.style === 'ripple') {
          const dist = Math.hypot(dx, dy);
          const speed = dt > 0 ? dist / dt : 0;
          if (dt < 200) {
            if (dist >= 4 && speed >= 0.04) {
              const pos = clientToGrid(e.clientX, e.clientY);
              if (pos) {
                const prevPos = clientToGrid(
                  e.clientX - dx,
                  e.clientY - dy
                ) || pos;
                const steps = Math.min(8, Math.max(1, Math.ceil(dist / Math.max(4, stepX))));
                const speedSpec = RIPPLE_SPEED_SPECS[resolved.speed] || RIPPLE_SPEED_SPECS.normal;
                const amp = Math.min(0.65, 0.24 + speed * 0.18) * resolved.intensity * speedSpec.pointerMult;
                for (let s = 1; s <= steps; s += 1) {
                  const t = s / steps;
                  const c = prevPos.col + (pos.col - prevPos.col) * t;
                  const r = prevPos.row + (pos.row - prevPos.row) * t;
                  injectWave(c, r, 2.2, amp, now);
                }
                scheduleLoop(false);
              }
            } else {
              // Accumulate sub-threshold displacement on high-polling-rate mice instead of resetting every 1-3px.
              shouldAdvancePrev = false;
            }
          }
        }
      } else {
        pointerVx = 0;
        pointerVy = 0;
      }

      if (shouldAdvancePrev) {
        prevPointerX = local.lx;
        prevPointerY = local.ly;
        prevPointerAt = now;
      }
      pointerX = local.lx;
      pointerY = local.ly;
      pointerInside = true;
      lastPointerAt = now;

      if (resolved.style !== 'ripple') {
        scheduleLoop(false);
      }
    }

    function onPointerDown(e) {
      if (!resolved.pointerEnabled) return;
      if (!activated || !resolved.enabled || isReducedMotionActive() || streamingPaused || isEnvironmentPaused()) return;
      if (e.button !== 0) return;
      const tgt = e && e.target;
      if (isPointerTargetIgnored(tgt, INTERACTIVE_DOWN_SELECTOR)) return;

      const local = clientToLocal(e.clientX, e.clientY);
      if (!local) return;

      const now = performance.now();
      pointerX = local.lx;
      pointerY = local.ly;
      pointerInside = true;
      lastPointerAt = now;

      if (resolved.style === 'stardust') {
        spawnStardustSparks(local.lx, local.ly);
      } else if (resolved.style === 'rain') {
        spawnRainRipple(local.lx, local.ly, true);
      } else if (resolved.style === 'constellation') {
        pulseConstellationNodes(local.lx, local.ly);
      } else {
        const pos = clientToGrid(e.clientX, e.clientY);
        if (!pos) return;
        const speedSpec = RIPPLE_SPEED_SPECS[resolved.speed] || RIPPLE_SPEED_SPECS.normal;
        injectWave(pos.col, pos.row, 3.6, 0.95 * resolved.intensity * speedSpec.pointerMult, now);
      }

      if (!isEnvironmentPaused()) {
        renderFrame(now);
      }
      scheduleLoop(true);
    }

    function applyConfigChange(prev) {
      const styleChanged = !prev || prev.style !== resolved.style;
      const densityChanged = !prev || prev.density !== resolved.density;

      if (prev && prev.pointerEnabled && !resolved.pointerEnabled) {
        resetPointerTracking();
        stardustSparks.length = 0;
        rainRipples.length = 0;
        for (let i = 0; i < constellationPool.length; i += 1) {
          constellationPool[i].pulse = 0;
        }
        if (resolved.style === 'ripple') {
          if (heightArr) heightArr.fill(0);
          if (velArr) velArr.fill(0);
          hasActiveWave = false;
        }
      }

      if (styleChanged) {
        resetParticlePools();
        if (resolved.style !== 'ripple') {
          releaseBuffers();
          releaseAtlas();
        }
        if (ctx && canvasEl) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        }
      } else if (densityChanged) {
        if (resolved.style === 'ripple') {
          releaseBuffers();
          releaseAtlas();
        } else {
          resetParticlePools();
        }
        if (ctx && canvasEl) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        }
      }
    }

    function handleEnvironmentChange() {
      if (!activated || !resolved.enabled) return;
      const prev = resolved;
      resolved = resolveConfig(getConfig());
      applyConfigChange(prev);
      if (isEnvironmentPaused()) {
        stopLoop();
        releaseCanvasMemory();
      } else {
        rebindHost();
        syncStreamingPause();
        if (!isEnvironmentPaused()) {
          renderFrame(performance.now());
        }
        scheduleLoop(true);
      }
    }

    function handleResize() {
      if (!activated || !resolved.enabled || isEnvironmentPaused() || streamingPaused) return;
      if (!isEnvironmentPaused()) {
        renderFrame(performance.now());
      }
      scheduleLoop(true);
    }

    function handleReducedMotionChange(e) {
      prefersReducedMotion = Boolean(e && e.matches);
      if (!activated || !resolved.enabled || isEnvironmentPaused() || streamingPaused) return;
      if (isReducedMotionActive()) {
        stopLoop();
        renderFrame(performance.now());
      } else {
        if (!isEnvironmentPaused()) {
          renderFrame(performance.now());
        }
        scheduleLoop(true);
      }
    }

    function attachListeners() {
      if (listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') return;
      listenersAttached = true;

      try {
        if (typeof window.matchMedia === 'function') {
          reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
          prefersReducedMotion = Boolean(reducedMotionMql && reducedMotionMql.matches);
          if (reducedMotionMql) {
            if (typeof reducedMotionMql.addEventListener === 'function') {
              reducedMotionMql.addEventListener('change', handleReducedMotionChange);
            } else if (typeof reducedMotionMql.addListener === 'function') {
              reducedMotionMql.addListener(handleReducedMotionChange);
            }
          }
        }
      } catch {}

      if (typeof MutationObserver !== 'undefined') {
        domObserver = new MutationObserver((mutations) => {
          for (let i = 0; i < mutations.length; i += 1) {
            const m = mutations[i];
            if (isOwnElement(m.target)) continue;
            if (m.type === 'childList' && areAllOwnNodes(m.addedNodes) && areAllOwnNodes(m.removedNodes)) {
              continue;
            }
            queueDomCheck();
            break;
          }
        });
        domObserver.observe(document.body || document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['style', 'class', 'hidden', 'aria-hidden'],
        });

        envObserver = new MutationObserver(() => {
          handleEnvironmentChange();
        });
        envObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-guise-theme', 'data-guise-accent', 'data-theme', 'data-ag-cs-motion'],
        });
        if (document.body) {
          envObserver.observe(document.body, {
            attributes: true,
            attributeFilter: ['data-has-browser-hole', 'data-has-drawer-browser-hole'],
          });
        }
      }

      document.addEventListener('visibilitychange', handleEnvironmentChange);
      window.addEventListener('resize', handleResize);
      window.addEventListener('pointermove', onPointerMove, { passive: true, capture: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    }

    function detachListeners() {
      if (!listenersAttached) return;
      listenersAttached = false;

      if (reducedMotionMql) {
        try {
          if (typeof reducedMotionMql.removeEventListener === 'function') {
            reducedMotionMql.removeEventListener('change', handleReducedMotionChange);
          } else if (typeof reducedMotionMql.removeListener === 'function') {
            reducedMotionMql.removeListener(handleReducedMotionChange);
          }
        } catch {}
        reducedMotionMql = null;
      }

      if (domObserver) {
        domObserver.disconnect();
        domObserver = null;
      }
      if (envObserver) {
        envObserver.disconnect();
        envObserver = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }

      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleEnvironmentChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerdown', onPointerDown, true);
      }
    }

    function activate() {
      if (activated || typeof document === 'undefined') return;
      activated = true;
      animStartAt = performance.now();
      lastWaveActivityAt = animStartAt;
      ensureStyles();
      attachListeners();
      streamingPaused = hasVisibleStreaming();
      if (isEnvironmentPaused()) {
        stopLoop();
        releaseCanvasMemory();
      } else {
        rebindHost();
        if (!streamingPaused) scheduleLoop(true);
      }
    }

    function deactivate() {
      if (!activated) return;
      activated = false;
      clearDomTimer();
      stopLoop();
      detachListeners();
      clearHost();
      removeStyles();
      streamingPaused = false;
    }

    return {
      mount(cfg) {
        mounted = true;
        resolved = resolveConfig(cfg !== undefined ? cfg : getConfig());
        if (resolved.enabled) {
          activate();
        } else {
          deactivate();
        }
      },

      update(cfg) {
        const prev = resolved;
        resolved = resolveConfig(cfg !== undefined ? cfg : getConfig());
        if (!mounted) return;
        if (!resolved.enabled) {
          deactivate();
          return;
        }
        if (!activated) {
          activate();
          return;
        }
        applyConfigChange(prev);
        if (isEnvironmentPaused()) {
          stopLoop();
          releaseCanvasMemory();
        } else {
          rebindHost();
          syncStreamingPause();
          if (!streamingPaused) {
            renderFrame(performance.now());
            scheduleLoop(true);
          }
        }
      },

      destroy() {
        mounted = false;
        deactivate();
      },
    };
  };
})(typeof __modules !== 'undefined' ? __modules : {});
