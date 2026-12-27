(function() {
  'use strict';

  var bootstrap = typeof __AGY_GUISE_BOOTSTRAP__ !== 'undefined' ? __AGY_GUISE_BOOTSTRAP__ : null;
  var mods = typeof __modules !== 'undefined' ? __modules : {};
  if (!bootstrap) return;

  var HOST_SELECTOR = '.agy-shell, .agy-home, .monaco-workbench, [data-testid="conversation-view"], [data-testid="agent-input-box"], [data-testid="sidebar-split"]';
  if (window.self !== window.top) { bootstrap.__result = { status: 'skipped-non-top' }; return; }

  function cancelPendingBoot() {
    var pending = window.__agyGuisePendingBoot;
    if (!pending) return;
    if (pending.onReady && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      try { document.removeEventListener('DOMContentLoaded', pending.onReady); } catch (_) {}
    }
    if (pending.observer && typeof pending.observer.disconnect === 'function') {
      try { pending.observer.disconnect(); } catch (_) {}
    }
    if (pending.intervalId) {
      try { clearInterval(pending.intervalId); } catch (_) {}
    }
    if (pending.timeoutId) {
      try { clearTimeout(pending.timeoutId); } catch (_) {}
    }
    try {
      delete window.__agyGuisePendingBoot;
    } catch (_) {
      window.__agyGuisePendingBoot = undefined;
    }
  }

  cancelPendingBoot();

  function mountRuntime() {

  var version = bootstrap.version || '0.6.0';
  var codeHash = bootstrap.codeHash || '';
  var cssText = typeof bootstrap.css === 'string' ? bootstrap.css : '';
  var bindingName = bootstrap.bindingName || '';
  var wm = typeof bootstrap.wm === 'string' ? bootstrap.wm.trim().toLowerCase() : '';
  var initialAssetOrigin = typeof bootstrap.assetOrigin === 'string' ? bootstrap.assetOrigin : '';

  if (window.__agyGuise) {
    if (window.__agyGuise.codeHash === codeHash) {
      if (typeof window.__agyGuise.setAssetOrigin === 'function') {
        window.__agyGuise.setAssetOrigin(initialAssetOrigin);
      }
      window.__agyGuise.updateConfig(bootstrap.config);
      if (typeof window.__agyGuise.setUpdateState === 'function' && bootstrap.updateState !== undefined) {
        window.__agyGuise.setUpdateState(bootstrap.updateState);
      }
      bootstrap.__result = { status: 'updated', codeHash: codeHash };
      return;
    }
    try { window.__agyGuise.destroy(); } catch (err) { console.warn('[agy-guise] cleanup:', err); }
  }

  var FALLBACK_DEFAULTS = {
    theme: 'obsidian',
    accent: 'cobalt',
    customAccent: '',
    corners: 'balanced',
    fontFamily: 'default',
    chatFontScale: 100,
    readingWidth: 'full',
    surfaceBlur: 'standard',
    bubbleStyle: 'prism',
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
    bgPalette: null
  };
  var DEFAULTS = Object.assign(
    {},
    FALLBACK_DEFAULTS,
    bootstrap.defaultConfig && typeof bootstrap.defaultConfig === 'object' ? bootstrap.defaultConfig : null
  );
  var BLUR_PX_MAP = { off: '0px', light: '8px', standard: '16px', rich: '24px' };
  var CUSTOM_ACCENT_PROPS = [
    '--primary', '--primary-foreground', '--link', '--color-primary',
    '--guise-prism', '--guise-prism-c1', '--guise-prism-c2', '--guise-prism-c3', '--guise-prism-c4'
  ];
  var ADAPTIVE_PROP_MAP = [
    ['--guise-tonal-0', 'tonal0'],
    ['--guise-tonal-1', 'tonal1'],
    ['--guise-tonal-2', 'tonal2'],
    ['--guise-tonal-3', 'tonal3'],
    ['--guise-tonal-4', 'tonal4'],
    ['--body-background', 'bodyBackground'],
    ['--shell', 'shell'],
    ['--shell-canvas', 'shellCanvas'],
    ['--background', 'background'],
    ['--content', 'content'],
    ['--sidebar', 'sidebar'],
    ['--card', 'card'],
    ['--card-border', 'cardBorder'],
    ['--border', 'border'],
    ['--muted', 'muted'],
    ['--secondary', 'secondary'],
    ['--popover', 'popover'],
    ['--popover-foreground', 'popoverForeground'],
    ['--foreground', 'foreground'],
    ['--secondary-foreground', 'secondaryForeground'],
    ['--muted-foreground', 'mutedForeground'],
    ['--placeholder', 'placeholder'],
    ['--scrim', 'scrim'],
    ['--guise-cg', 'cg'],
    ['--guise-pill-bg', 'pillBg'],
    ['--guise-bubble', 'bubble'],
    ['--guise-popover-bg', 'popoverBg'],
    ['--guise-menu-bg', 'menuBg'],
    ['--guise-menu-bd', 'menuBd'],
    ['--guise-code-bg', 'codeBg'],
    ['--primary', 'primary'],
    ['--primary-foreground', 'primaryForeground'],
    ['--link', 'link'],
    ['--color-primary', 'primary'],
    ['--guise-prism', 'prism'],
    ['--guise-prism-c1', 'c1'],
    ['--guise-prism-c2', 'c2'],
    ['--guise-prism-c3', 'c3'],
    ['--guise-prism-c4', 'c4']
  ];
  var ADAPTIVE_STYLE_PROPS = ADAPTIVE_PROP_MAP.map(function(pair) { return pair[0]; }).concat(['color-scheme']);
  var ROOT_STYLE_PROPS = [
    '--guise-chat-scale', '--guise-blur',
    '--guise-bg-opacity', '--guise-bg-blur',
    '--guise-surface-alpha', '--guise-reading-veil', '--guise-edge-veil', '--guise-sidebar-alpha',
    '--guise-side-panel-alpha'
  ].concat(ADAPTIVE_STYLE_PROPS);
  var TITLEBAR_FALLBACKS = {
    obsidian: { color: '#09090B', symbolColor: '#C4C4CE' },
    warm: { color: '#10100F', symbolColor: '#CEC8BC' },
    light: { color: '#E8EEF6', symbolColor: '#334155' },
    midnight: { color: '#0A0E1A', symbolColor: '#C2CBE0' },
    forest: { color: '#0B110E', symbolColor: '#BFD0C6' },
    paper: { color: '#EFECE6', symbolColor: '#3A352F' },
    washi: { color: '#0C0C0E', symbolColor: '#DDD8D0' },
    'washi-light': { color: '#ECE6DA', symbolColor: '#3E3831' },
    eclipse: { color: '#07080C', symbolColor: '#C9C8C6' },
    'eclipse-light': { color: '#F2E6EC', symbolColor: '#504B66' },
    impasto: { color: '#0B0E12', symbolColor: '#F1EEE6' },
    starvault: { color: '#090a14', symbolColor: '#D4CEE8' },
    astra: { color: '#111317', symbolColor: '#C9C6BE' },
    'astra-light': { color: '#f3f1e8', symbolColor: '#3A3730' }
  };
  var PRISM_SELECTOR = '.surface-composer-card, [data-testid="queued-messages-card"]';

  var currentConfig = mergeConfig(DEFAULTS, bootstrap.config);
  var currentUpdateState = bootstrap.updateState || null;
  var currentAssetOrigin = initialAssetOrigin;
  var wallpaperAsset = {
    id: bootstrap.wallpaperAsset && typeof bootstrap.wallpaperAsset.id === 'string' ? bootstrap.wallpaperAsset.id : '',
    dataUrl: bootstrap.wallpaperAsset && typeof bootstrap.wallpaperAsset.dataUrl === 'string' ? bootstrap.wallpaperAsset.dataUrl : ''
  };
  var root = document.documentElement;
  var MIRRORED_ATTRS = [
    'data-theme', 'data-ag-cs-theme', 'data-ag-cs-accent', 'data-ag-cs-palette',
    'data-ag-cs-motion', 'data-ag-cs-ignore-rm'
  ];
  var originalMirroredAttrs = {};
  MIRRORED_ATTRS.forEach(function(attr) {
    if (root.hasAttribute(attr)) {
      originalMirroredAttrs[attr] = root.getAttribute(attr);
    }
  });
  var adoptedSheet = null;
  var fallbackStyleEl = null;
  var sheetOrderTimer = 0;
  var destroyed = false;
  var prismActive = false;
  var prismRaf = 0;
  var prismObserver = null;
  var prismObserverTimer = 0;
  var pointerX = -9999;
  var pointerY = -9999;
  var subModules = {};

  function mergeConfig(base, patch) {
    var out = Object.assign({}, DEFAULTS, base || {});
    if (patch && typeof patch === 'object') {
      Object.keys(DEFAULTS).forEach(function(k) {
        if (patch[k] !== undefined) out[k] = patch[k];
      });
    }
    return out;
  }

  function ensureSheetOrder() {
    if (destroyed) return;
    if (adoptedSheet) {
      try {
        var sheets = document.adoptedStyleSheets;
        if (sheets && sheets.length) {
          var idx = sheets.indexOf(adoptedSheet);
          if (idx !== sheets.length - 1) {
            document.adoptedStyleSheets = sheets.filter(function(s) { return s !== adoptedSheet; }).concat([adoptedSheet]);
          }
        }
      } catch (_) {}
      return;
    }
    if (fallbackStyleEl && fallbackStyleEl.parentNode) {
      var parent = fallbackStyleEl.parentNode;
      if (parent.lastElementChild !== fallbackStyleEl) parent.appendChild(fallbackStyleEl);
    }
  }

  function injectCss() {
    if (!cssText) return;
    try {
      if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document) {
        var sheet = new CSSStyleSheet();
        sheet.replaceSync(cssText);
        document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]);
        adoptedSheet = sheet;
        if (sheetOrderTimer) clearTimeout(sheetOrderTimer);
        sheetOrderTimer = setTimeout(function() { sheetOrderTimer = 0; ensureSheetOrder(); }, 800);
        return;
      }
    } catch (_) {}
    var prev = document.getElementById('agy-guise-skin');
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
    fallbackStyleEl = document.createElement('style');
    fallbackStyleEl.id = 'agy-guise-skin';
    fallbackStyleEl.setAttribute('data-agy-guise-own', '1');
    fallbackStyleEl.textContent = cssText;
    (document.head || root).appendChild(fallbackStyleEl);
    if (sheetOrderTimer) clearTimeout(sheetOrderTimer);
    sheetOrderTimer = setTimeout(function() { sheetOrderTimer = 0; ensureSheetOrder(); }, 800);
  }

  function removeCss() {
    if (sheetOrderTimer) {
      clearTimeout(sheetOrderTimer);
      sheetOrderTimer = 0;
    }
    if (adoptedSheet) {
      try {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function(s) { return s !== adoptedSheet; });
      } catch (_) {}
      adoptedSheet = null;
    }
    if (fallbackStyleEl && fallbackStyleEl.parentNode) fallbackStyleEl.parentNode.removeChild(fallbackStyleEl);
    fallbackStyleEl = null;
  }

  function syncTitleBar() {
    try {
      var overlay = window.electronNative && window.electronNative.setTitleBarOverlay;
      if (typeof overlay !== 'function') return;
      var fb = TITLEBAR_FALLBACKS[currentConfig.theme] || TITLEBAR_FALLBACKS.obsidian;
      var cs = getComputedStyle(root);
      var color = cs.getPropertyValue('--sidebar').trim() || fb.color;
      var symbolColor = cs.getPropertyValue('--secondary-foreground').trim() || fb.symbolColor;
      overlay.call(window.electronNative, { color: color, symbolColor: symbolColor });
    } catch (_) {}
  }

  function normalizeHex(v) {
    if (typeof v !== 'string') return '';
    var s = v.trim();
    if (s.charAt(0) === '#') s = s.slice(1);
    if (/^[0-9a-fA-F]{6}$/.test(s)) return '#' + s.toUpperCase();
    if (/^[0-9a-fA-F]{3}$/.test(s)) {
      return '#' + (s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2)).toUpperCase();
    }
    return '';
  }

  function rgbToHsl(r, g, b) {
    var r0 = r / 255;
    var g0 = g / 255;
    var b0 = b / 255;
    var max = Math.max(r0, g0, b0);
    var min = Math.min(r0, g0, b0);
    var h = 0;
    var s = 0;
    var l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r0) h = (g0 - b0) / d + (g0 < b0 ? 6 : 0);
      else if (max === g0) h = (b0 - r0) / d + 2;
      else h = (r0 - g0) / d + 4;
      h *= 60;
    }
    return { h: h, s: s * 100, l: l * 100 };
  }

  function hslToHex(h, s, l) {
    var hn = ((h % 360) + 360) % 360;
    var sn = Math.max(0, Math.min(100, s)) / 100;
    var ln = Math.max(0, Math.min(100, l)) / 100;
    var c = (1 - Math.abs(2 * ln - 1)) * sn;
    var x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
    var m = ln - c / 2;
    var r1 = 0, g1 = 0, b1 = 0;
    if (hn < 60) { r1 = c; g1 = x; }
    else if (hn < 120) { r1 = x; g1 = c; }
    else if (hn < 180) { g1 = c; b1 = x; }
    else if (hn < 240) { g1 = x; b1 = c; }
    else if (hn < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    function toHex(v) {
      var n = Math.max(0, Math.min(255, Math.round((v + m) * 255)));
      return (n < 16 ? '0' : '') + n.toString(16).toUpperCase();
    }
    return '#' + toHex(r1) + toHex(g1) + toHex(b1);
  }

  function relativeLuminance(r, g, b) {
    function lin(v) {
      var c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function deriveCustomAccentVars(hex, isLight) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    var lum = relativeLuminance(r, g, b);
    var contrastDark = (lum + 0.05) / 0.0534;
    var contrastLight = 1.05 / (lum + 0.05);
    var primaryForeground = contrastDark >= contrastLight ? '#0B0B0E' : '#FFFFFF';
    var hsl = rgbToHsl(r, g, b);
    var linkL = isLight
      ? Math.max(22, Math.min(48, hsl.l - 10))
      : Math.min(86, Math.max(56, hsl.l + 10));
    var link = hslToHex(hsl.h, hsl.s, linkL);
    var prismL = Math.max(40, Math.min(72, hsl.l));
    var c1 = hslToHex(hsl.h, hsl.s, prismL);
    var c2 = hslToHex(hsl.h + 28, hsl.s, prismL);
    var c3 = hslToHex(hsl.h - 28, hsl.s, prismL);
    var c4 = hslToHex(hsl.h + 52, hsl.s, prismL);
    var prism = '#FFFFFFF0, ' + c1 + ' 24%, ' + c2 + ' 50%, ' + c3 + ' 75%, ' + c4 + ' 92%, transparent';
    return {
      primary: hex,
      primaryForeground: primaryForeground,
      link: link,
      prism: prism,
      c1: c1,
      c2: c2,
      c3: c3,
      c4: c4
    };
  }

  function applyRootAttrs() {
    var baseIsLight = currentConfig.theme === 'light' || currentConfig.theme === 'paper' ||
      currentConfig.theme === 'washi-light' || currentConfig.theme === 'eclipse-light' ||
      currentConfig.theme === 'astra-light';
    var paletteMod = mods.wallpaperPalette || window.__agyGuisePalette || null;
    var useAdaptive = currentConfig.bgMode === 'wallpaper' &&
      Boolean(currentConfig.bgAutoPalette) &&
      Boolean(currentConfig.bgPalette) &&
      Boolean(paletteMod && typeof paletteMod.deriveAdaptiveVars === 'function');
    var adaptive = useAdaptive
      ? safeRun('wallpaperPalette.deriveAdaptiveVars', function() {
        return paletteMod.deriveAdaptiveVars(currentConfig.bgPalette, {
          tintStrength: currentConfig.bgTintStrength,
          toneMode: currentConfig.bgTone || 'auto',
          baseIsLight: baseIsLight
        });
      })
      : null;

    var isLight = adaptive ? Boolean(adaptive.isLight) : baseIsLight;
    var csTheme = isLight ? 'light' : 'dark';
    var csPalette = currentConfig.theme === 'warm' ? 'warm' : 'obsidian';
    var motionMode = currentConfig.reducedMotion || 'system';
    var fontScale = Number(currentConfig.chatFontScale);
    if (!isFinite(fontScale)) fontScale = 100;
    fontScale = Math.max(90, Math.min(120, fontScale));

    var bgMode = currentConfig.bgMode || 'none';
    var bgActive = (bgMode === 'shader') || (bgMode === 'wallpaper' && Boolean(wallpaperAsset.dataUrl));
    var bgOpacity = Number(currentConfig.bgOpacity);
    if (!isFinite(bgOpacity)) bgOpacity = 55;
    bgOpacity = Math.max(10, Math.min(95, bgOpacity));
    var bgBlur = Number(currentConfig.bgBlur);
    if (!isFinite(bgBlur)) bgBlur = 4;
    bgBlur = Math.max(0, Math.min(24, bgBlur));
    var surfaceAlpha = 0.88 - ((bgOpacity - 10) / 85) * 0.76;
    var readingVeil = Math.min(0.92, surfaceAlpha + 0.14);
    var edgeVeil = Math.max(0.04, surfaceAlpha - 0.12);
    var sidebarAlpha = Math.max(0.22, Math.min(0.78, surfaceAlpha * 0.82 + 0.14));
    var sidePanelAlpha = Math.max(0.36, Math.min(0.86, surfaceAlpha * 0.78 + 0.26));

    root.setAttribute('data-agy-guise', '1');
    root.setAttribute('data-guise-theme', currentConfig.theme);
    root.setAttribute('data-guise-accent', currentConfig.accent);
    root.setAttribute('data-guise-corners', currentConfig.corners);
    root.setAttribute('data-guise-font', currentConfig.fontFamily || 'default');
    root.setAttribute('data-guise-read-width', currentConfig.readingWidth || 'full');
    root.setAttribute('data-guise-blur', currentConfig.surfaceBlur || 'standard');
    root.setAttribute('data-guise-motion', motionMode);
    root.setAttribute('data-guise-bubble', currentConfig.bubbleStyle);
    root.setAttribute('data-guise-prism', currentConfig.prismRim ? 'on' : 'off');
    root.setAttribute('data-guise-aura', currentConfig.bottomAura ? 'on' : 'off');
    root.setAttribute('data-guise-ripple', currentConfig.chatRipple);
    root.setAttribute('data-guise-ripple-style', currentConfig.rippleStyle || 'ripple');
    root.setAttribute('data-guise-ripple-pointer', currentConfig.ripplePointer === false ? 'off' : 'on');
    root.setAttribute('data-guise-feather', currentConfig.streamFeather ? 'on' : 'off');
    root.setAttribute('data-guise-mascot', currentConfig.mascot);
    root.setAttribute('data-guise-bg-mode', bgMode);
    root.setAttribute('data-guise-bg-active', bgActive ? '1' : '0');
    root.setAttribute('data-guise-bg-shader', currentConfig.bgShader || 'eclipse');
    root.setAttribute('data-guise-adaptive-palette', adaptive ? '1' : '0');
    if (wm) {
      root.setAttribute('data-guise-wm', wm);
    } else {
      root.removeAttribute('data-guise-wm');
    }
    root.setAttribute('data-theme', csTheme);
    root.setAttribute('data-ag-cs-theme', csTheme);
    root.setAttribute('data-ag-cs-accent', currentConfig.accent);
    root.setAttribute('data-ag-cs-palette', csPalette);

    if (motionMode === 'on') {
      root.setAttribute('data-ag-cs-motion', 'off');
      root.removeAttribute('data-ag-cs-ignore-rm');
    } else if (motionMode === 'off') {
      root.removeAttribute('data-ag-cs-motion');
      root.setAttribute('data-ag-cs-ignore-rm', '1');
    } else {
      root.removeAttribute('data-ag-cs-motion');
      root.removeAttribute('data-ag-cs-ignore-rm');
    }

    var bodyEl = document.body;
    function setBoth(prop, val, prio) {
      root.style.setProperty(prop, val, prio || '');
      if (bodyEl) bodyEl.style.setProperty(prop, val, prio || '');
    }
    function removeBoth(prop) {
      root.style.removeProperty(prop);
      if (bodyEl) bodyEl.style.removeProperty(prop);
    }

    root.style.setProperty('--guise-chat-scale', String(fontScale / 100));
    root.style.setProperty('--guise-blur', BLUR_PX_MAP[currentConfig.surfaceBlur] || '16px');
    root.style.setProperty('--guise-bg-opacity', String(Number((bgOpacity / 100).toFixed(3))));
    root.style.setProperty('--guise-bg-blur', String(bgBlur) + 'px');
    setBoth('--guise-surface-alpha', surfaceAlpha.toFixed(3));
    setBoth('--guise-reading-veil', readingVeil.toFixed(3));
    setBoth('--guise-edge-veil', edgeVeil.toFixed(3));
    setBoth('--guise-sidebar-alpha', sidebarAlpha.toFixed(3));
    setBoth('--guise-side-panel-alpha', sidePanelAlpha.toFixed(3));

    if (adaptive) {
      setBoth('color-scheme', isLight ? 'light' : 'dark', 'important');
      ADAPTIVE_PROP_MAP.forEach(function(pair) {
        if (adaptive[pair[1]]) {
          setBoth(pair[0], adaptive[pair[1]], 'important');
        }
      });
    } else {
      ADAPTIVE_STYLE_PROPS.forEach(function(prop) { removeBoth(prop); });
    }

    var customHex = normalizeHex(currentConfig.customAccent);
    if (customHex) {
      var vars = deriveCustomAccentVars(customHex, isLight);
      setBoth('--primary', vars.primary, 'important');
      setBoth('--primary-foreground', vars.primaryForeground, 'important');
      setBoth('--link', vars.link, 'important');
      setBoth('--color-primary', vars.primary, 'important');
      setBoth('--guise-prism', vars.prism, 'important');
      setBoth('--guise-prism-c1', vars.c1, 'important');
      setBoth('--guise-prism-c2', vars.c2, 'important');
      setBoth('--guise-prism-c3', vars.c3, 'important');
      setBoth('--guise-prism-c4', vars.c4, 'important');
    } else if (!adaptive) {
      CUSTOM_ACCENT_PROPS.forEach(function(prop) { removeBoth(prop); });
    }

    syncTitleBar();
  }

  function restoreRootAttrs() {
    [
      'data-agy-guise', 'data-guise-theme', 'data-guise-accent', 'data-guise-corners',
      'data-guise-font', 'data-guise-read-width', 'data-guise-blur', 'data-guise-motion',
      'data-guise-bubble', 'data-guise-prism', 'data-guise-aura', 'data-guise-ripple',
      'data-guise-ripple-style', 'data-guise-ripple-pointer', 'data-guise-feather', 'data-guise-mascot',
      'data-guise-wm', 'data-guise-bg-mode', 'data-guise-bg-active', 'data-guise-bg-shader',
      'data-guise-adaptive-palette'
    ].forEach(function(a) { root.removeAttribute(a); });
    ROOT_STYLE_PROPS.forEach(function(prop) {
      root.style.removeProperty(prop);
      if (document.body) document.body.style.removeProperty(prop);
    });
    MIRRORED_ATTRS.forEach(function(attr) {
      if (Object.prototype.hasOwnProperty.call(originalMirroredAttrs, attr) && originalMirroredAttrs[attr] !== null) {
        root.setAttribute(attr, originalMirroredAttrs[attr]);
      } else {
        root.removeAttribute(attr);
      }
    });
  }

  function updatePrismFrame() {
    prismRaf = 0;
    if (!prismActive || destroyed) return;
    var nodes = document.querySelectorAll(PRISM_SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.getClientRects().length) {
        if (el.hasAttribute('data-agy-guise-prism-box')) el.removeAttribute('data-agy-guise-prism-box');
        continue;
      }
      if (el.getAttribute('data-agy-guise-prism-box') !== '1') {
        el.setAttribute('data-agy-guise-prism-box', '1');
      }
      var r = el.getBoundingClientRect();
      var dx = Math.max(r.left - pointerX, 0, pointerX - r.right);
      var dy = Math.max(r.top - pointerY, 0, pointerY - r.bottom);
      var inRange = Math.hypot(dx, dy) <= 280;
      el.style.setProperty('--guise-px', inRange ? Math.round(pointerX - r.left) + 'px' : '-9999px');
      el.style.setProperty('--guise-py', inRange ? Math.round(pointerY - r.top) + 'px' : '-9999px');
    }
  }

  function schedulePrismScan() {
    if (!prismActive || destroyed) return;
    if (prismObserverTimer) clearTimeout(prismObserverTimer);
    prismObserverTimer = setTimeout(function() {
      prismObserverTimer = 0;
      if (prismActive && !destroyed && !prismRaf) {
        prismRaf = requestAnimationFrame(updatePrismFrame);
      }
    }, 180);
  }

  function onPrismPointerMove(e) {
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (!prismRaf) prismRaf = requestAnimationFrame(updatePrismFrame);
  }

  function syncPrismTracker(enabled) {
    if (enabled && !prismActive && !destroyed) {
      prismActive = true;
      window.addEventListener('pointermove', onPrismPointerMove, { passive: true });
      if (typeof MutationObserver === 'function' && !prismObserver) {
        var observeTarget = document.body || document.documentElement;
        if (observeTarget) {
          prismObserver = new MutationObserver(schedulePrismScan);
          prismObserver.observe(observeTarget, { childList: true, subtree: true });
        }
      }
      prismRaf = requestAnimationFrame(updatePrismFrame);
    } else if (!enabled && prismActive) {
      prismActive = false;
      window.removeEventListener('pointermove', onPrismPointerMove);
      if (prismRaf) { cancelAnimationFrame(prismRaf); prismRaf = 0; }
      if (prismObserverTimer) { clearTimeout(prismObserverTimer); prismObserverTimer = 0; }
      if (prismObserver) { prismObserver.disconnect(); prismObserver = null; }
      pointerX = -9999;
      pointerY = -9999;
      var marked = document.querySelectorAll('[data-agy-guise-prism-box]');
      for (var i = 0; i < marked.length; i++) {
        marked[i].removeAttribute('data-agy-guise-prism-box');
        marked[i].style.removeProperty('--guise-px');
        marked[i].style.removeProperty('--guise-py');
      }
    }
  }

  function sendToDaemon(payload) {
    try {
      var fn = bindingName && typeof window[bindingName] === 'function' ? window[bindingName] : null;
      if (fn) Promise.resolve(fn(JSON.stringify(payload))).catch(function(err) { console.warn('[agy-guise] bridge:', err); });
    } catch (err) { console.warn('[agy-guise] bridge:', err); }
  }

  function safeRun(name, fn) {
    try { return fn(); } catch (err) { console.warn('[agy-guise]', name, err); return null; }
  }

  function getConfig() { return Object.assign({}, currentConfig); }

  function updateConfig(next) {
    if (destroyed) return getConfig();
    currentConfig = mergeConfig(currentConfig, next);
    applyRootAttrs();
    syncPrismTracker(Boolean(currentConfig.prismRim));
    Object.keys(subModules).forEach(function(name) {
      var inst = subModules[name];
      if (!inst) return;
      if (typeof inst.update === 'function') safeRun(name + '.update', function() { inst.update(getConfig()); });
      else if (typeof inst.updateConfig === 'function') safeRun(name + '.updateConfig', function() { inst.updateConfig(getConfig()); });
      else if (typeof inst.sync === 'function') safeRun(name + '.sync', function() { inst.sync(getConfig()); });
    });
    return getConfig();
  }

  function getAssetOrigin() {
    return currentAssetOrigin;
  }

  function setAssetOrigin(nextOrigin) {
    if (destroyed) return currentAssetOrigin;
    currentAssetOrigin = typeof nextOrigin === 'string' ? nextOrigin : '';
    return currentAssetOrigin;
  }

  function getWallpaperAsset() {
    return { id: wallpaperAsset.id, dataUrl: wallpaperAsset.dataUrl };
  }

  function setWallpaperAsset(id, dataUrl) {
    if (destroyed) return getWallpaperAsset();
    wallpaperAsset = {
      id: typeof id === 'string' ? id : '',
      dataUrl: typeof dataUrl === 'string' ? dataUrl : ''
    };
    applyRootAttrs();
    if (subModules.sceneBg) {
      if (typeof subModules.sceneBg.setWallpaperAsset === 'function') {
        safeRun('sceneBg.setWallpaperAsset', function() { subModules.sceneBg.setWallpaperAsset(getWallpaperAsset()); });
      }
      if (typeof subModules.sceneBg.update === 'function') {
        safeRun('sceneBg.update', function() { subModules.sceneBg.update(getConfig()); });
      }
    }
    return getWallpaperAsset();
  }

  function handlePreviewConfig(patch) { updateConfig(patch); }
  function handlePatchConfig(patch) { updateConfig(patch); sendToDaemon({ type: 'patchConfig', patch: patch }); }
  function handleResetConfig() {
    wallpaperAsset = { id: '', dataUrl: '' };
    if (subModules.sceneBg && typeof subModules.sceneBg.setWallpaperAsset === 'function') {
      safeRun('sceneBg.setWallpaperAsset', function() { subModules.sceneBg.setWallpaperAsset(getWallpaperAsset()); });
    }
    updateConfig(DEFAULTS);
    sendToDaemon({ type: 'resetConfig' });
  }
  function handleSetWallpaper(dataUrl, palette, patch) {
    var nextPatch = Object.assign({}, patch || {});
    var wpId = typeof nextPatch.bgWallpaperId === 'string' && nextPatch.bgWallpaperId
      ? nextPatch.bgWallpaperId
      : ('wp-' + Date.now());
    nextPatch.bgWallpaperId = wpId;
    if (!nextPatch.bgMode) nextPatch.bgMode = 'wallpaper';
    if (palette !== undefined && nextPatch.bgPalette === undefined) nextPatch.bgPalette = palette;
    wallpaperAsset = {
      id: wpId,
      dataUrl: typeof dataUrl === 'string' ? dataUrl : ''
    };
    if (subModules.sceneBg && typeof subModules.sceneBg.setWallpaperAsset === 'function') {
      safeRun('sceneBg.setWallpaperAsset', function() { subModules.sceneBg.setWallpaperAsset(getWallpaperAsset()); });
    }
    updateConfig(nextPatch);
    sendToDaemon({ type: 'setWallpaper', dataUrl: wallpaperAsset.dataUrl, palette: palette || null, patch: nextPatch });
  }
  function handleClearWallpaper(patch) {
    var nextPatch = Object.assign({ bgWallpaperId: '', bgPalette: null }, patch || {});
    wallpaperAsset = { id: '', dataUrl: '' };
    if (subModules.sceneBg && typeof subModules.sceneBg.setWallpaperAsset === 'function') {
      safeRun('sceneBg.setWallpaperAsset', function() { subModules.sceneBg.setWallpaperAsset(getWallpaperAsset()); });
    }
    updateConfig(nextPatch);
    sendToDaemon({ type: 'clearWallpaper', patch: nextPatch });
  }
  function toggleDrawer() {
    if (subModules.settingsDrawer && typeof subModules.settingsDrawer.toggle === 'function') {
      safeRun('settingsDrawer.toggle', function() { subModules.settingsDrawer.toggle(); });
    }
  }
  function openSettings() {
    if (destroyed) return false;
    var drawer = subModules.settingsDrawer;
    if (!drawer) return false;
    if (typeof drawer.open === 'function') {
      safeRun('settingsDrawer.open', function() { drawer.open(); });
      return true;
    }
    if (typeof drawer.toggle === 'function') {
      safeRun('settingsDrawer.toggle', function() { drawer.toggle(); });
      return true;
    }
    return false;
  }
  function applyPatch(patch) {
    if (destroyed || !patch || typeof patch !== 'object') return getConfig();
    handlePatchConfig(patch);
    return getConfig();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelPendingBoot();
    syncPrismTracker(false);
    Object.keys(subModules).forEach(function(name) {
      var inst = subModules[name];
      if (inst && typeof inst.destroy === 'function') safeRun(name + '.destroy', function() { inst.destroy(); });
    });
    subModules = {};
    removeCss();
    restoreRootAttrs();
    if (window.__agyGuise === api) {
      try { delete window.__agyGuise; } catch (_) { window.__agyGuise = undefined; }
    }
  }

  injectCss();
  applyRootAttrs();
  syncPrismTracker(Boolean(currentConfig.prismRim));

  [
    ['sceneBg', 'createSceneBg', function() { return { getConfig: getConfig, getWallpaperAsset: getWallpaperAsset }; }],
    ['pulseSkinner', 'createPulseSkinner', function() { return { getConfig: getConfig }; }],
    ['mascot', 'createMascot', function() {
      return {
        getConfig: getConfig,
        getAssetOrigin: function() { return currentAssetOrigin; }
      };
    }],
    ['aura', 'createAura', function() { return { getConfig: getConfig }; }],
    ['rippleField', 'createRippleField', function() { return { getConfig: getConfig }; }],
    ['streamFeather', 'createStreamFeather', function() { return { getConfig: getConfig }; }],
    ['turnSmoothScroll', 'createTurnSmoothScroll', function() { return getConfig(); }],
    ['settingsDrawer', 'createSettingsDrawer', function() {
      return {
        getConfig: getConfig,
        onPreviewConfig: handlePreviewConfig,
        onPatchConfig: handlePatchConfig,
        onResetConfig: handleResetConfig,
        onSetWallpaper: handleSetWallpaper,
        onClearWallpaper: handleClearWallpaper,
        getWallpaperAsset: getWallpaperAsset,
        updateState: currentUpdateState,
        onCheckUpdate: function() { sendToDaemon({ type: 'checkUpdate' }); },
        onApplyUpdate: function() { sendToDaemon({ type: 'applyUpdate' }); },
        onMascotAction: function(kind) {
          var mascot = subModules.mascot;
          if (mascot && typeof mascot.triggerDemo === 'function') mascot.triggerDemo(kind);
        },
        version: version
      };
    }]
  ].forEach(function(spec) {
    var factory = mods[spec[1]];
    if (typeof factory !== 'function') return;
    var inst = safeRun(spec[0] + '.init', function() { return factory(spec[2]()); });
    if (inst) {
      subModules[spec[0]] = inst;
      if (typeof inst.mount === 'function') safeRun(spec[0] + '.mount', function() { inst.mount(getConfig()); });
      else if (typeof inst.start === 'function') safeRun(spec[0] + '.start', function() { inst.start(getConfig()); });
    }
  });

  var api = {
    version: version,
    codeHash: codeHash,
    getConfig: getConfig,
    updateConfig: updateConfig,
    applyPatch: applyPatch,
    setAssetOrigin: setAssetOrigin,
    getAssetOrigin: getAssetOrigin,
    setWallpaperAsset: setWallpaperAsset,
    getWallpaperAsset: getWallpaperAsset,
    toggleDrawer: toggleDrawer,
    openSettings: openSettings,
    setUpdateState: function(nextState) {
      currentUpdateState = nextState || null;
      if (!destroyed && subModules.settingsDrawer && typeof subModules.settingsDrawer.setUpdateState === 'function') {
        safeRun('settingsDrawer.setUpdateState', function() { subModules.settingsDrawer.setUpdateState(currentUpdateState); });
      }
      return currentUpdateState;
    },
    triggerMascotDemo: function(kind) {
      return Boolean(
        subModules.mascot &&
          typeof subModules.mascot.triggerDemo === 'function' &&
          subModules.mascot.triggerDemo(kind)
      );
    },
    destroy: destroy
  };
  window.__agyGuise = api;
  bootstrap.__result = { status: 'injected', version: version, codeHash: codeHash };
  }

  function scheduleDeferredBoot() {
    cancelPendingBoot();
    var pending = {
      onReady: null,
      observer: null,
      intervalId: 0,
      timeoutId: 0
    };
    window.__agyGuisePendingBoot = pending;

    function tryMount() {
      if (window.__agyGuisePendingBoot !== pending) return;
      if (document.readyState !== 'loading' && document.querySelector(HOST_SELECTOR)) {
        cancelPendingBoot();
        mountRuntime();
      }
    }

    if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
      pending.onReady = tryMount;
      document.addEventListener('DOMContentLoaded', tryMount);
    }

    var observeTarget = document.documentElement || document;
    if (typeof MutationObserver === 'function' && observeTarget) {
      try {
        pending.observer = new MutationObserver(tryMount);
        pending.observer.observe(observeTarget, { childList: true, subtree: true });
      } catch (_) {
        pending.observer = null;
      }
    }

    pending.intervalId = setInterval(tryMount, 400);
    pending.timeoutId = setTimeout(function() {
      if (window.__agyGuisePendingBoot === pending) {
        cancelPendingBoot();
      }
    }, 15000);
  }

  if (document.readyState === 'loading') {
    scheduleDeferredBoot();
    bootstrap.__result = { status: 'defer' };
    return;
  }

  if (!document.querySelector(HOST_SELECTOR)) {
    scheduleDeferredBoot();
    var elapsed = typeof performance !== 'undefined' && performance && typeof performance.now === 'function'
      ? performance.now()
      : 0;
    bootstrap.__result = { status: elapsed < 15000 ? 'defer' : 'skipped-non-host' };
    return;
  }

  mountRuntime();
})();
