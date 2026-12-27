(function(exports) {
  'use strict';

  var HOST_ID = 'agy-guise-drawer-host';
  var DEFAULT_HINT = 'Alt+Shift+G / Ctrl+Alt+G';

  var TABS = [
    { id: 'appearance', label: '外观' },
    { id: 'atmosphere', label: '光影' },
    { id: 'mascot', label: '桌宠' }
  ];

  var PRESETS = [
    {
      id: 'focus',
      label: '极夜专注',
      patch: {
        theme: 'obsidian',
        accent: 'cobalt',
        customAccent: '',
        corners: 'balanced',
        bubbleStyle: 'glass',
        fontFamily: 'default',
        chatFontScale: 100,
        readingWidth: 'comfortable',
        surfaceBlur: 'standard',
        bottomAura: true,
        auraBrightness: 50,
        auraScope: 'all',
        chatRipple: 'off',
        reducedMotion: 'system'
      }
    },
    {
      id: 'warm-read',
      label: '暖绒阅读',
      patch: {
        theme: 'warm',
        accent: 'cobalt',
        customAccent: '',
        corners: 'soft',
        bubbleStyle: 'glass',
        fontFamily: 'serif',
        chatFontScale: 105,
        readingWidth: 'focused',
        surfaceBlur: 'standard',
        bottomAura: true,
        auraTone: 'warm',
        auraBrightness: 45,
        chatRipple: 'off',
        mascotHabitat: 'campfire',
        reducedMotion: 'system'
      }
    },
    {
      id: 'cyber',
      label: '赛博霓虹',
      patch: {
        theme: 'obsidian',
        accent: 'iris',
        customAccent: '',
        corners: 'sharp',
        bubbleStyle: 'prism',
        fontFamily: 'default',
        readingWidth: 'full',
        surfaceBlur: 'rich',
        bottomAura: true,
        auraTone: 'neon',
        auraBrightness: 80,
        auraSpeed: 'lively',
        chatRipple: 'medium',
        rippleStyle: 'ripple',
        rippleCharset: 'kana',
        prismRim: true,
        reducedMotion: 'system'
      }
    },
    {
      id: 'minimal',
      label: '极简省电',
      patch: {
        theme: 'obsidian',
        accent: 'mono',
        customAccent: '',
        corners: 'sharp',
        bubbleStyle: 'glass',
        surfaceBlur: 'off',
        bottomAura: false,
        chatRipple: 'off',
        prismRim: false,
        streamFeather: false,
        reducedMotion: 'on',
        mascot: 'off'
      }
    }
  ];

  var SHOWCASE_THEMES = [
    {
      id: 'starvault',
      label: '碎镜星穹',
      subtitle: '星穹紫蓝 · Gemini 娘',
      dots: ['#090A14', '#A78BFA', '#38BDF8'],
      patch: { theme: 'starvault', accent: 'cobalt', customAccent: '', bubbleStyle: 'prism', mascot: 'gemini', bgMode: 'none', bgShader: 'starvault' }
    }
  ];

  function isLightTheme(themeName) {
    return themeName === 'light' ||
      themeName === 'paper' ||
      themeName === 'washi-light' ||
      themeName === 'eclipse-light' ||
      themeName === 'astra-light';
  }

  var THEMES = [
    { id: 'obsidian', label: '黑曜石', hint: 'Obsidian' },
    { id: 'warm', label: '暖灰', hint: 'Warm' },
    { id: 'light', label: '极简白', hint: 'Light' },
    { id: 'midnight', label: '午夜蓝', hint: 'Midnight' },
    { id: 'forest', label: '苍松墨', hint: 'Forest' },
    { id: 'paper', label: '柔纸白', hint: 'Paper' },
    { id: 'starvault', label: '碎镜星穹', hint: 'Starvault' }
  ];

  // 缩略图配色对齐 src/browser/skin/tokens.css 中的 --shell-canvas / --sidebar / --background / --card / --muted / --primary
  var THEME_PREVIEW = {
    obsidian: {
      canvas: '#08090C',
      sidebar: '#09090B',
      surface: '#0B0B0E',
      bar1: '#141418',
      bar2: '#1C1C22',
      primary: '#3B82F6',
      border: 'rgba(218, 228, 255, 0.08)'
    },
    warm: {
      canvas: '#0E0D0C',
      sidebar: '#10100F',
      surface: '#141413',
      bar1: '#1B1A18',
      bar2: '#22201D',
      primary: '#D97757',
      border: 'rgba(245, 240, 230, 0.09)'
    },
    light: {
      canvas: '#E6EDF7',
      sidebar: '#E8EEF6',
      surface: '#F4F7FB',
      bar1: '#FFFFFF',
      bar2: '#E9EFF8',
      primary: '#2563EB',
      border: 'rgba(15, 23, 42, 0.10)'
    },
    midnight: {
      canvas: '#060913',
      sidebar: '#070B16',
      surface: '#090D1A',
      bar1: '#11182C',
      bar2: '#17213B',
      primary: '#3B82F6',
      border: 'rgba(165, 191, 255, 0.12)'
    },
    forest: {
      canvas: '#070C09',
      sidebar: '#080E0B',
      surface: '#0A110E',
      bar1: '#121E18',
      bar2: '#182820',
      primary: '#10B981',
      border: 'rgba(181, 230, 204, 0.12)'
    },
    paper: {
      canvas: '#EAE6DD',
      sidebar: '#EFECE6',
      surface: '#F7F5F0',
      bar1: '#FCFBF8',
      bar2: '#EDE9E0',
      primary: '#2563EB',
      border: 'rgba(41, 37, 36, 0.12)'
    },
    starvault: {
      canvas: '#090A14',
      sidebar: '#0B0D1B',
      surface: '#121428',
      bar1: '#1B1F3B',
      bar2: '#252B4F',
      primary: '#A78BFA',
      border: 'rgba(167, 139, 250, 0.16)'
    },
    astra: {
      canvas: '#111317',
      sidebar: '#14171D',
      surface: '#1B1F26',
      bar1: '#252A34',
      bar2: '#313845',
      primary: '#D6493F',
      border: 'rgba(235, 176, 76, 0.16)'
    },
    'astra-light': {
      canvas: '#F3F1E8',
      sidebar: '#E6E3D8',
      surface: '#FAF8F2',
      bar1: '#EAE7DC',
      bar2: '#DFDBD0',
      primary: '#B93A32',
      border: 'rgba(30, 34, 38, 0.12)'
    }
  };

  var BG_MODES = [
    { id: 'none', label: '纯色' },
    { id: 'wallpaper', label: '自定义壁纸' }
  ];

  var BG_TONES = [
    { id: 'auto', label: '跟随图片' },
    { id: 'dark', label: '深色' },
    { id: 'light', label: '浅色' }
  ];

  var ACCENTS = [
    { id: 'cobalt', label: 'Cobalt', dot: '#3B82F6' },
    { id: 'iris', label: 'Iris', dot: '#8B5CF6' },
    { id: 'amber', label: 'Amber', dot: '#F59E0B' },
    { id: 'mono', label: 'Mono', dot: '#E2E8F0' }
  ];

  var CORNERS = [
    { id: 'sharp', label: '利落' },
    { id: 'balanced', label: '均衡' },
    { id: 'soft', label: '柔和' }
  ];

  // 圆角弧度按 tokens.css --guise-r-md (7 / 12 / 16px) 等比例缩放 (2.8 / 4.8 / 6.4)
  var CORNER_ICONS = {
    sharp: '<svg class="corner-ico" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 10V4.8A2.8 2.8 0 0 1 4.8 2H10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    balanced: '<svg class="corner-ico" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 10V6.8A4.8 4.8 0 0 1 6.8 2H10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    soft: '<svg class="corner-ico" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 10V8.4A6.4 6.4 0 0 1 8.4 2H10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
  };

  var BUBBLE_STYLES = [
    { id: 'glass', label: '简约' },
    { id: 'prism', label: '棱镜' },
    { id: 'aura', label: '星云' }
  ];

  var FONT_FAMILIES = [
    { id: 'default', label: '原生' },
    { id: 'system', label: '系统' },
    { id: 'serif', label: '衬线' },
    { id: 'mono', label: '等宽' }
  ];

  var READING_WIDTHS = [
    { id: 'full', label: '全宽' },
    { id: 'comfortable', label: '舒适' },
    { id: 'focused', label: '专注' }
  ];

  var SURFACE_BLURS = [
    { id: 'off', label: '关', hint: '关闭' },
    { id: 'light', label: '轻' },
    { id: 'standard', label: '标准' },
    { id: 'rich', label: '浓' }
  ];

  var AURA_SCOPES = [
    { id: 'all', label: '全页' },
    { id: 'home', label: '首页' },
    { id: 'chat', label: '对话' }
  ];

  var AURA_SPEEDS = [
    { id: 'calm', label: '柔和' },
    { id: 'normal', label: '标准' },
    { id: 'lively', label: '灵动' }
  ];

  var AURA_TONES = [
    { id: 'follow', label: '跟随', dot: 'linear-gradient(135deg, var(--d-accent), #8B5CF6)' },
    { id: 'prism', label: '棱镜', dot: 'conic-gradient(from 45deg, #4285F4, #9B72CB, #EA4335, #FBBC04, #4285F4)' },
    { id: 'warm', label: '暖金', dot: '#e4b878' },
    { id: 'cobalt', label: '钴蓝', dot: '#3B82F6' },
    { id: 'iris', label: '紫罗兰', dot: '#8B5CF6' },
    { id: 'amber', label: '琥珀', dot: '#F59E0B' },
    { id: 'neon', label: '霓虹', dot: 'linear-gradient(135deg, #22d3ee, #a855f7)' },
    { id: 'mono', label: '单色', dot: '#94A3B8' }
  ];

  var CHAT_RIPPLES = [
    { id: 'off', label: '关', hint: '关闭' },
    { id: 'subtle', label: '微弱' },
    { id: 'medium', label: '适中' },
    { id: 'full', label: '充沛' }
  ];

  var RIPPLE_STYLES = [
    { id: 'ripple', label: '波纹' },
    { id: 'stardust', label: '星尘' },
    { id: 'rain', label: '雨丝' },
    { id: 'constellation', label: '星座' }
  ];

  var RIPPLE_CHARSETS = [
    { id: 'alnum', label: '字母' },
    { id: 'kana', label: '假名' },
    { id: 'matrix', label: '矩阵' },
    { id: 'dots', label: '星点' }
  ];

  var RIPPLE_SCOPES = [
    { id: 'all', label: '全页' },
    { id: 'home', label: '首页' },
    { id: 'chat', label: '对话' }
  ];

  var RIPPLE_DENSITIES = [
    { id: 'sparse', label: '稀疏' },
    { id: 'normal', label: '标准' },
    { id: 'dense', label: '致密' }
  ];

  var RIPPLE_SPEEDS = [
    { id: 'calm', label: '柔和' },
    { id: 'normal', label: '标准' },
    { id: 'lively', label: '灵动' }
  ];

  var REDUCED_MOTIONS = [
    { id: 'system', label: '随系统' },
    { id: 'on', label: '开启' },
    { id: 'off', label: '关闭' }
  ];

  var MASCOTS = [
    { id: 'off', label: '关', hint: '关闭' },
    { id: 'crab', label: '双宠' },
    { id: 'minis', label: '+迷你' },
    { id: 'quad', label: '全员' },
    { id: 'quad-minis', label: '全家福' },
    { id: 'gemini', label: 'Gemini 娘', hint: 'Gemini 娘（Q 版矢量）' }
  ];

  var MASCOT_ROLES = [
    { id: 'c', label: '火蟹', dot: '#d97757' },
    { id: 'k', label: '暗影猫', dot: '#947fd6' },
    { id: 'd', label: '白龙', dot: '#d7dfef' },
    { id: 'w', label: '蓝鲸', dot: '#4e6fff' },
    { id: 'm', label: '迷你×3', hint: '迷你蟹×3', dot: '#f2b84b' }
  ];

  var MASCOT_HABITATS = [
    { id: 'auto', label: '自动' },
    { id: 'off', label: '关闭' },
    { id: 'lamp', label: '台灯' },
    { id: 'lantern', label: '灯笼' },
    { id: 'candle', label: '蜡烛' },
    { id: 'campfire', label: '营火' },
    { id: 'crystal', label: '水晶' },
    { id: 'starjar', label: '星瓶' },
    { id: 'cactus', label: '仙人掌' },
    { id: 'hourglass', label: '沙漏' },
    { id: 'coffee', label: '咖啡' },
    { id: 'books', label: '书堆' },
    { id: 'vinyl', label: '黑胶' }
  ];

  var MASCOT_ACTIONS = [
    { id: 'feedDonut', label: '甜甜圈', feedback: '已投喂甜甜圈' },
    { id: 'feedCoffee', label: '咖啡', feedback: '已递上咖啡' },
    { id: 'stack', label: '叠高高', feedback: '已触发叠高高' },
    { id: 'cheer', label: '欢呼', feedback: '已触发欢呼' },
    { id: 'theater', label: '剧场', feedback: '已开启小剧场' }
  ];

  var MASCOT_SPECIES = ['c', 'k', 'd', 'w'];
  var MASCOT_PRESETS = {
    off: { c: false, k: false, d: false, w: false, minis: false, gemini: false },
    crab: { c: true, k: true, d: false, w: false, minis: false, gemini: false },
    dual: { c: true, k: true, d: false, w: false, minis: false, gemini: false },
    minis: { c: true, k: true, d: false, w: false, minis: true, gemini: false },
    quad: { c: true, k: true, d: true, w: true, minis: false, gemini: false },
    'quad-minis': { c: true, k: true, d: true, w: true, minis: true, gemini: false },
    gemini: { c: false, k: false, d: false, w: false, minis: false, gemini: true }
  };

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

  function contrastFg(hex) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    function lin(v) {
      var c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    var lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    var contrastDark = (lum + 0.05) / 0.0534;
    var contrastLight = 1.05 / (lum + 0.05);
    return contrastDark >= contrastLight ? '#0B0B0E' : '#FFFFFF';
  }

  function parseMascot(val) {
    if (val === false) return Object.assign({}, MASCOT_PRESETS.off);
    var s = typeof val === 'string' ? val.trim().toLowerCase() : '';
    if (!s) return Object.assign({}, MASCOT_PRESETS['quad-minis']);
    if (s === 'false' || s === 'none') return Object.assign({}, MASCOT_PRESETS.off);
    if (MASCOT_PRESETS[s]) return Object.assign({}, MASCOT_PRESETS[s]);
    var m = /^r:(?:([ckdw][0-4](?:,[ckdw][0-4])*)?(\+m)?)$/.exec(s);
    if (!m) return Object.assign({}, MASCOT_PRESETS['quad-minis']);
    var st = { c: false, k: false, d: false, w: false, minis: Boolean(m[2]), gemini: false };
    if (m[1]) {
      var parts = m[1].split(','), seen = {}, rawTotal = 0;
      for (var i = 0; i < parts.length; i++) {
        var sp = parts[i].charAt(0), n = Number(parts[i].slice(1));
        if (MASCOT_SPECIES.indexOf(sp) === -1 || seen[sp] || !isFinite(n) || n < 0 || n > 4 || Math.floor(n) !== n) {
          return Object.assign({}, MASCOT_PRESETS['quad-minis']);
        }
        seen[sp] = true; rawTotal += n; st[sp] = n > 0;
      }
      if (rawTotal > 6) return Object.assign({}, MASCOT_PRESETS['quad-minis']);
    }
    return st;
  }

  function encodeMascot(st) {
    var s = st || {};
    var c = Boolean(s.c), k = Boolean(s.k), d = Boolean(s.d), w = Boolean(s.w), minis = Boolean(s.minis);
    if (s.gemini && !c && !k && !d && !w && !minis) return 'gemini';
    if (!c && !k && !d && !w && !minis) return 'off';
    if (c && k && !d && !w) return minis ? 'minis' : 'crab';
    if (c && k && d && w) return minis ? 'quad-minis' : 'quad';
    var slots = MASCOT_SPECIES.filter(function(sp) { return s[sp]; }).map(function(sp) { return sp + '1'; });
    return 'r:' + slots.join(',') + (minis ? '+m' : '');
  }

  function countMascotRoles(st) {
    if (!st) return 0;
    return (st.c ? 1 : 0) + (st.k ? 1 : 0) + (st.d ? 1 : 0) + (st.w ? 1 : 0) + (st.minis ? 1 : 0);
  }

  function findLabel(items, id) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) return items[i].label;
    }
    return '';
  }

  var STYLES = [
    ':host {',
    '  all: initial;',
    '  position: fixed;',
    '  inset: 0;',
    '  z-index: 2147483000;',
    '  pointer-events: none;',
    '  --d-font-sans: var(--font-sans, system-ui, -apple-system, "Ubuntu", "Noto Sans CJK SC", "Source Han Sans SC", "Segoe UI Variable", "Microsoft YaHei UI", sans-serif);',
    '  --d-font-mono: var(--font-mono, "JetBrains Mono", "Fira Code", "Ubuntu Mono", "Noto Sans Mono CJK SC", "Cascadia Code", ui-monospace, monospace);',
    '  font-family: var(--d-font-sans);',
    '  --d-r-panel: 12px;',
    '  --d-r-card: 10px;',
    '  --d-r-ctrl: 6px;',
    '  --d-r-item: 5px;',
    '  --d-r-switch: 999px;',
    '  --d-r-thumb: 999px;',
    '  --d-r-chip: 5px;',
    '  --d-bg: rgba(14, 16, 22, 0.90);',
    '  --d-bg-solid: rgba(14, 16, 22, 0.98);',
    '  --d-bg-opaque: #0E1016;',
    '  --d-dot-gap: #13151B;',
    '  --d-card-bg: rgba(255, 255, 255, 0.03);',
    '  --d-card-border: rgba(255, 255, 255, 0.07);',
    '  --d-divider: rgba(255, 255, 255, 0.055);',
    '  --d-specular: rgba(255, 255, 255, 0.11);',
    '  --d-border: rgba(218, 228, 255, 0.12);',
    '  --d-hairline: rgba(255, 255, 255, 0.07);',
    '  --d-indent-line: rgba(255, 255, 255, 0.09);',
    '  --d-seg-bg: rgba(255, 255, 255, 0.04);',
    '  --d-seg-border: rgba(255, 255, 255, 0.075);',
    '  --d-seg-active-bg: rgba(255, 255, 255, 0.12);',
    '  --d-seg-active-text: #F5F6FA;',
    '  --d-seg-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 1px 2px rgba(0, 0, 0, 0.25);',
    '  --d-hover-bg: rgba(255, 255, 255, 0.065);',
    '  --d-chip-bg: rgba(255, 255, 255, 0.03);',
    '  --d-chip-active-bg: rgba(255, 255, 255, 0.075);',
    '  --d-chip-active-border: rgba(255, 255, 255, 0.18);',
    '  --d-text: #F2F2F5;',
    '  --d-muted: #9BA2B2;',
    '  --d-dim: #7F8798;',
    '  --d-track: rgba(255, 255, 255, 0.14);',
    '  --d-accent: #3B82F6;',
    '  --d-accent-fg: #F8FAFC;',
    '  --d-slider-fill: color-mix(in srgb, var(--d-accent) 88%, var(--d-text));',
    '  --d-thumb-bg: #F8FAFC;',
    '  --d-thumb-border: rgba(14, 16, 22, 0.65);',
    '  --d-switch-off: rgba(255, 255, 255, 0.11);',
    '  --d-switch-off-border: rgba(255, 255, 255, 0.14);',
    '  --d-switch-thumb-off: rgba(255, 255, 255, 0.78);',
    '  --d-swatch-border: rgba(255, 255, 255, 0.18);',
    '  --d-swatch-ring: rgba(255, 255, 255, 0.88);',
    '  --d-focus: color-mix(in srgb, var(--d-accent) 75%, var(--d-text));',
    '  --d-shadow: 0 20px 50px -12px rgba(0, 0, 0, 0.78), 0 4px 14px rgba(0, 0, 0, 0.36);',
    '  --d-scrollbar: rgba(218, 228, 255, 0.16);',
    '  --d-scrollbar-hover: rgba(218, 228, 255, 0.30);',
    '  --d-input-bg: rgba(0, 0, 0, 0.26);',
    '  --d-warn: #FBBF24;',
    '  --d-ok: #34D399;',
    '  --d-err: #F87171;',
    '}',
    ':host([data-corners="sharp"]) {',
    '  --d-r-panel: 8px;',
    '  --d-r-card: 6px;',
    '  --d-r-ctrl: 4px;',
    '  --d-r-item: 3px;',
    '  --d-r-switch: 4px;',
    '  --d-r-thumb: 2px;',
    '  --d-r-chip: 3px;',
    '}',
    ':host([data-corners="balanced"]) {',
    '  --d-r-panel: 12px;',
    '  --d-r-card: 10px;',
    '  --d-r-ctrl: 6px;',
    '  --d-r-item: 5px;',
    '  --d-r-switch: 999px;',
    '  --d-r-thumb: 999px;',
    '  --d-r-chip: 5px;',
    '}',
    ':host([data-corners="soft"]) {',
    '  --d-r-panel: 16px;',
    '  --d-r-card: 14px;',
    '  --d-r-ctrl: 9px;',
    '  --d-r-item: 7px;',
    '  --d-r-switch: 999px;',
    '  --d-r-thumb: 999px;',
    '  --d-r-chip: 7px;',
    '}',
    ':host([data-theme="warm"]) {',
    '  --d-bg: rgba(22, 20, 18, 0.90);',
    '  --d-bg-solid: rgba(22, 20, 18, 0.98);',
    '  --d-bg-opaque: #161412;',
    '  --d-dot-gap: #1B1917;',
    '  --d-card-bg: rgba(255, 245, 232, 0.03);',
    '  --d-card-border: rgba(255, 245, 232, 0.075);',
    '  --d-divider: rgba(255, 245, 232, 0.058);',
    '  --d-specular: rgba(255, 245, 232, 0.10);',
    '  --d-border: rgba(245, 240, 230, 0.12);',
    '  --d-hairline: rgba(255, 245, 232, 0.075);',
    '  --d-indent-line: rgba(255, 245, 232, 0.095);',
    '  --d-seg-bg: rgba(255, 244, 228, 0.04);',
    '  --d-seg-border: rgba(255, 244, 228, 0.075);',
    '  --d-seg-active-bg: rgba(255, 244, 228, 0.12);',
    '  --d-seg-active-text: #FAF7F2;',
    '  --d-seg-active-shadow: inset 0 1px 0 rgba(255, 244, 228, 0.12), 0 1px 2px rgba(0, 0, 0, 0.28);',
    '  --d-hover-bg: rgba(255, 244, 228, 0.065);',
    '  --d-chip-bg: rgba(255, 245, 232, 0.03);',
    '  --d-chip-active-bg: rgba(255, 245, 232, 0.08);',
    '  --d-chip-active-border: rgba(255, 245, 232, 0.18);',
    '  --d-text: #F2EFE9;',
    '  --d-muted: #A9A295;',
    '  --d-dim: #8E8679;',
    '  --d-track: rgba(255, 244, 228, 0.14);',
    '  --d-thumb-bg: #FAF7F2;',
    '  --d-thumb-border: rgba(22, 20, 18, 0.65);',
    '  --d-switch-off: rgba(255, 244, 228, 0.11);',
    '  --d-switch-off-border: rgba(255, 244, 228, 0.14);',
    '  --d-switch-thumb-off: rgba(255, 244, 228, 0.78);',
    '  --d-swatch-border: rgba(255, 244, 228, 0.18);',
    '  --d-swatch-ring: rgba(255, 244, 228, 0.88);',
    '  --d-shadow: 0 20px 50px -12px rgba(6, 4, 2, 0.80), 0 4px 14px rgba(0, 0, 0, 0.38);',
    '  --d-scrollbar: rgba(245, 240, 230, 0.16);',
    '  --d-scrollbar-hover: rgba(245, 240, 230, 0.30);',
    '  --d-input-bg: rgba(0, 0, 0, 0.24);',
    '}',
    ':host([data-theme="light"]), :host([data-effective-light="1"]) {',
    '  --d-bg: rgba(242, 245, 249, 0.94);',
    '  --d-bg-solid: rgba(242, 245, 249, 0.98);',
    '  --d-bg-opaque: #F2F5F9;',
    '  --d-dot-gap: #FFFFFF;',
    '  --d-card-bg: #FFFFFF;',
    '  --d-card-border: rgba(15, 23, 42, 0.08);',
    '  --d-divider: rgba(15, 23, 42, 0.065);',
    '  --d-specular: rgba(255, 255, 255, 0.92);',
    '  --d-border: rgba(15, 23, 42, 0.12);',
    '  --d-hairline: rgba(15, 23, 42, 0.08);',
    '  --d-indent-line: rgba(15, 23, 42, 0.10);',
    '  --d-seg-bg: rgba(15, 23, 42, 0.045);',
    '  --d-seg-border: rgba(15, 23, 42, 0.075);',
    '  --d-seg-active-bg: #FFFFFF;',
    '  --d-seg-active-text: #0F172A;',
    '  --d-seg-active-shadow: 0 1px 2px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.05);',
    '  --d-hover-bg: rgba(15, 23, 42, 0.05);',
    '  --d-chip-bg: rgba(15, 23, 42, 0.03);',
    '  --d-chip-active-bg: rgba(15, 23, 42, 0.065);',
    '  --d-chip-active-border: rgba(15, 23, 42, 0.18);',
    '  --d-text: #0F172A;',
    '  --d-muted: #4B5565;',
    '  --d-dim: #64748B;',
    '  --d-track: rgba(15, 23, 42, 0.14);',
    '  --d-thumb-bg: #FFFFFF;',
    '  --d-thumb-border: rgba(15, 23, 42, 0.28);',
    '  --d-switch-off: rgba(15, 23, 42, 0.13);',
    '  --d-switch-off-border: rgba(15, 23, 42, 0.15);',
    '  --d-switch-thumb-off: #FFFFFF;',
    '  --d-swatch-border: rgba(15, 23, 42, 0.16);',
    '  --d-swatch-ring: #0F172A;',
    '  --d-shadow: 0 18px 48px -12px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(15, 23, 42, 0.06);',
    '  --d-scrollbar: rgba(15, 23, 42, 0.16);',
    '  --d-scrollbar-hover: rgba(15, 23, 42, 0.30);',
    '  --d-input-bg: rgba(15, 23, 42, 0.04);',
    '  --d-warn: #D97706;',
    '  --d-ok: #059669;',
    '  --d-err: #DC2626;',
    '}',
    ':host([data-theme="midnight"]) {',
    '  --d-bg: rgba(10, 15, 30, 0.92);',
    '  --d-bg-solid: rgba(10, 15, 30, 0.98);',
    '  --d-bg-opaque: #0A0F1E;',
    '  --d-dot-gap: #10172B;',
    '  --d-border: rgba(165, 191, 255, 0.14);',
    '  --d-scrollbar: rgba(165, 191, 255, 0.18);',
    '  --d-scrollbar-hover: rgba(165, 191, 255, 0.32);',
    '}',
    ':host([data-theme="forest"]) {',
    '  --d-bg: rgba(11, 19, 15, 0.92);',
    '  --d-bg-solid: rgba(11, 19, 15, 0.98);',
    '  --d-bg-opaque: #0B130F;',
    '  --d-dot-gap: #111D17;',
    '  --d-border: rgba(181, 230, 204, 0.14);',
    '  --d-scrollbar: rgba(181, 230, 204, 0.18);',
    '  --d-scrollbar-hover: rgba(181, 230, 204, 0.32);',
    '}',
    ':host([data-theme="paper"]) {',
    '  --d-bg: rgba(247, 245, 240, 0.95);',
    '  --d-bg-solid: rgba(247, 245, 240, 0.98);',
    '  --d-bg-opaque: #F7F5F0;',
    '  --d-dot-gap: #FCFBF8;',
    '  --d-card-bg: #FCFBF8;',
    '  --d-card-border: rgba(41, 37, 36, 0.09);',
    '  --d-divider: rgba(41, 37, 36, 0.07);',
    '  --d-border: rgba(41, 37, 36, 0.13);',
    '  --d-text: #1C1917;',
    '  --d-muted: #5C554C;',
    '  --d-dim: #736B60;',
    '}',
    ':host([data-theme="washi"]) {',
    '  --d-bg: rgba(20, 20, 23, 0.92);',
    '  --d-bg-solid: rgba(20, 20, 23, 0.98);',
    '  --d-bg-opaque: #141417;',
    '  --d-dot-gap: #1C1C21;',
    '  --d-card-bg: rgba(246, 238, 224, 0.032);',
    '  --d-card-border: rgba(242, 190, 66, 0.14);',
    '  --d-divider: rgba(246, 238, 224, 0.065);',
    '  --d-border: rgba(242, 190, 66, 0.18);',
    '  --d-text: #F4EFE6;',
    '  --d-muted: #B6ADA0;',
    '  --d-dim: #8A8175;',
    '  --d-scrollbar: rgba(242, 190, 66, 0.18);',
    '  --d-scrollbar-hover: rgba(242, 190, 66, 0.32);',
    '}',
    ':host([data-theme="washi-light"]) {',
    '  --d-bg: rgba(250, 247, 240, 0.95);',
    '  --d-bg-solid: rgba(250, 247, 240, 0.98);',
    '  --d-bg-opaque: #FAF7F0;',
    '  --d-dot-gap: #FFFFFF;',
    '  --d-card-bg: #FFFFFF;',
    '  --d-card-border: rgba(90, 107, 120, 0.14);',
    '  --d-divider: rgba(90, 107, 120, 0.09);',
    '  --d-border: rgba(90, 107, 120, 0.20);',
    '  --d-text: #1F1B18;',
    '  --d-muted: #5A534C;',
    '  --d-dim: #7C7369;',
    '  --d-scrollbar: rgba(90, 107, 120, 0.20);',
    '  --d-scrollbar-hover: rgba(90, 107, 120, 0.34);',
    '}',
    ':host([data-theme="eclipse"]) {',
    '  --d-bg: rgba(14, 16, 24, 0.92);',
    '  --d-bg-solid: rgba(14, 16, 24, 0.98);',
    '  --d-bg-opaque: #0E1018;',
    '  --d-dot-gap: #151926;',
    '  --d-card-bg: rgba(138, 184, 216, 0.036);',
    '  --d-card-border: rgba(138, 184, 216, 0.13);',
    '  --d-divider: rgba(138, 184, 216, 0.07);',
    '  --d-border: rgba(138, 184, 216, 0.18);',
    '  --d-text: #EEF3FA;',
    '  --d-muted: #98ACC4;',
    '  --d-dim: #6E829E;',
    '  --d-scrollbar: rgba(138, 184, 216, 0.20);',
    '  --d-scrollbar-hover: rgba(138, 184, 216, 0.34);',
    '}',
    ':host([data-theme="eclipse-light"]) {',
    '  --d-bg: rgba(249, 238, 243, 0.95);',
    '  --d-bg-solid: rgba(249, 238, 243, 0.98);',
    '  --d-bg-opaque: #F9EEF3;',
    '  --d-dot-gap: #FFFFFF;',
    '  --d-card-bg: rgba(255, 255, 255, 0.88);',
    '  --d-card-border: rgba(35, 100, 121, 0.13);',
    '  --d-divider: rgba(35, 100, 121, 0.085);',
    '  --d-border: rgba(35, 100, 121, 0.19);',
    '  --d-text: #162B35;',
    '  --d-muted: #46616E;',
    '  --d-dim: #6A8390;',
    '  --d-scrollbar: rgba(35, 100, 121, 0.18);',
    '  --d-scrollbar-hover: rgba(35, 100, 121, 0.32);',
    '}',
    ':host([data-theme="impasto"]) {',
    '  --d-bg: rgba(18, 22, 28, 0.92);',
    '  --d-bg-solid: rgba(18, 22, 28, 0.98);',
    '  --d-bg-opaque: #12161C;',
    '  --d-dot-gap: #1A2028;',
    '  --d-card-bg: rgba(94, 156, 148, 0.042);',
    '  --d-card-border: rgba(94, 156, 148, 0.14);',
    '  --d-divider: rgba(241, 238, 230, 0.07);',
    '  --d-border: rgba(94, 156, 148, 0.20);',
    '  --d-text: #F1EEE6;',
    '  --d-muted: #9BB0B8;',
    '  --d-dim: #6D828C;',
    '  --d-scrollbar: rgba(94, 156, 148, 0.20);',
    '  --d-scrollbar-hover: rgba(94, 156, 148, 0.34);',
    '}',
    ':host([data-theme="starvault"]) {',
    '  --d-bg: rgba(9, 10, 20, 0.92);',
    '  --d-bg-solid: rgba(9, 10, 20, 0.98);',
    '  --d-bg-opaque: #090A14;',
    '  --d-dot-gap: #121428;',
    '  --d-card-bg: rgba(167, 139, 250, 0.045);',
    '  --d-card-border: rgba(167, 139, 250, 0.15);',
    '  --d-divider: rgba(167, 139, 250, 0.08);',
    '  --d-border: rgba(167, 139, 250, 0.22);',
    '  --d-text: #EEF0FF;',
    '  --d-muted: #A4AED4;',
    '  --d-dim: #7682AD;',
    '  --d-scrollbar: rgba(167, 139, 250, 0.20);',
    '  --d-scrollbar-hover: rgba(167, 139, 250, 0.34);',
    '}',
    ':host([data-theme="astra"]) {',
    '  --d-bg: rgba(17, 19, 23, 0.92);',
    '  --d-bg-solid: rgba(17, 19, 23, 0.98);',
    '  --d-bg-opaque: #111317;',
    '  --d-dot-gap: #1B1F26;',
    '  --d-card-bg: rgba(235, 176, 76, 0.036);',
    '  --d-card-border: rgba(235, 176, 76, 0.14);',
    '  --d-divider: rgba(240, 235, 225, 0.07);',
    '  --d-border: rgba(235, 176, 76, 0.20);',
    '  --d-text: #F0EDE6;',
    '  --d-muted: #A7ADB8;',
    '  --d-dim: #7B8290;',
    '  --d-scrollbar: rgba(235, 176, 76, 0.18);',
    '  --d-scrollbar-hover: rgba(235, 176, 76, 0.32);',
    '}',
    ':host([data-theme="astra-light"]) {',
    '  --d-bg: rgba(243, 241, 232, 0.95);',
    '  --d-bg-solid: rgba(243, 241, 232, 0.98);',
    '  --d-bg-opaque: #F3F1E8;',
    '  --d-dot-gap: #FFFFFF;',
    '  --d-card-bg: #FAF8F2;',
    '  --d-card-border: rgba(45, 55, 54, 0.13);',
    '  --d-divider: rgba(45, 55, 54, 0.08);',
    '  --d-border: rgba(45, 55, 54, 0.19);',
    '  --d-text: #1D2124;',
    '  --d-muted: #525A60;',
    '  --d-dim: #737C82;',
    '  --d-scrollbar: rgba(45, 55, 54, 0.18);',
    '  --d-scrollbar-hover: rgba(45, 55, 54, 0.32);',
    '}',
    ':host([data-accent="cobalt"]) { --d-accent: #3B82F6; --d-accent-fg: #F8FAFC; }',
    ':host([data-theme="warm"][data-accent="cobalt"]) { --d-accent: #D97757; --d-accent-fg: #F8FAFC; }',
    ':host([data-theme="forest"][data-accent="cobalt"]) { --d-accent: #10B981; --d-accent-fg: #051610; }',
    ':host([data-theme="light"][data-accent="cobalt"]), :host([data-theme="paper"][data-accent="cobalt"]), :host([data-effective-light="1"][data-accent="cobalt"]) { --d-accent: #2563EB; --d-accent-fg: #FFFFFF; }',
    ':host([data-theme="washi"][data-accent="cobalt"]) { --d-accent: #F67D62; --d-accent-fg: #141417; }',
    ':host([data-theme="washi-light"][data-accent="cobalt"]) { --d-accent: #B03016; --d-accent-fg: #FAF7F0; }',
    ':host([data-theme="eclipse"][data-accent="cobalt"]) { --d-accent: #F2BF4E; --d-accent-fg: #0E1018; }',
    ':host([data-theme="eclipse-light"][data-accent="cobalt"]) { --d-accent: #236479; --d-accent-fg: #FFFFFF; }',
    ':host([data-theme="impasto"][data-accent="cobalt"]) { --d-accent: #D4AE5E; --d-accent-fg: #1A1406; }',
    ':host([data-theme="starvault"][data-accent="cobalt"]) { --d-accent: #A78BFA; --d-accent-fg: #090A14; }',
    ':host([data-theme="astra"][data-accent="cobalt"]) { --d-accent: #D6493F; --d-accent-fg: #FAF7F0; }',
    ':host([data-theme="astra-light"][data-accent="cobalt"]) { --d-accent: #B93A32; --d-accent-fg: #FFFFFF; }',
    ':host([data-accent="iris"]) { --d-accent: #8B5CF6; --d-accent-fg: #F8FAFC; }',
    ':host([data-theme="light"][data-accent="iris"]), :host([data-theme="paper"][data-accent="iris"]), :host([data-effective-light="1"][data-accent="iris"]) { --d-accent: #7C3AED; --d-accent-fg: #FFFFFF; }',
    ':host([data-accent="amber"]) { --d-accent: #F59E0B; --d-accent-fg: #0B0B0E; }',
    ':host([data-theme="light"][data-accent="amber"]), :host([data-theme="paper"][data-accent="amber"]), :host([data-effective-light="1"][data-accent="amber"]) { --d-accent: #D97706; --d-accent-fg: #FFFFFF; }',
    ':host([data-accent="mono"]) { --d-accent: #E2E8F0; --d-accent-fg: #0B0B0E; }',
    ':host([data-theme="light"][data-accent="mono"]), :host([data-theme="paper"][data-accent="mono"]), :host([data-effective-light="1"][data-accent="mono"]) { --d-accent: #1E293B; --d-accent-fg: #F8FAFC; }',
    '* { box-sizing: border-box; }',
    'button, input { font-family: inherit; }',
    '::selection { background: color-mix(in srgb, var(--d-accent) 32%, transparent); color: var(--d-text); }',
    '.panel {',
    '  pointer-events: none;',
    '  position: fixed;',
    '  top: 12px;',
    '  right: 12px;',
    '  width: min(352px, calc(100vw - 24px));',
    '  max-height: min(740px, calc(100vh - 28px));',
    '  display: flex;',
    '  flex-direction: column;',
    '  overflow: hidden;',
    '  border-radius: var(--d-r-panel);',
    '  border: 1px solid var(--d-border);',
    '  background: var(--d-bg);',
    '  backdrop-filter: blur(20px) saturate(135%);',
    '  -webkit-backdrop-filter: blur(20px) saturate(135%);',
    '  box-shadow: inset 0 1px 0 var(--d-specular), var(--d-shadow);',
    '  color: var(--d-text);',
    '  opacity: 0;',
    '  transform-origin: top right;',
    '  transform: translateY(-4px) scale(0.985);',
    '  transition: opacity 0.16s ease, transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0.16s ease;',
    '  visibility: hidden;',
    '}',
    ':host([data-blur="off"]) .panel {',
    '  background: var(--d-bg-solid);',
    '  backdrop-filter: none;',
    '  -webkit-backdrop-filter: none;',
    '}',
    ':host([data-blur="light"]) .panel {',
    '  backdrop-filter: blur(10px) saturate(135%);',
    '  -webkit-backdrop-filter: blur(10px) saturate(135%);',
    '}',
    ':host([data-blur="standard"]) .panel {',
    '  backdrop-filter: blur(20px) saturate(135%);',
    '  -webkit-backdrop-filter: blur(20px) saturate(135%);',
    '}',
    ':host([data-blur="rich"]) .panel {',
    '  backdrop-filter: blur(28px) saturate(145%);',
    '  -webkit-backdrop-filter: blur(28px) saturate(145%);',
    '}',
    '.panel:focus { outline: none; }',
    '.panel.open {',
    '  pointer-events: auto;',
    '  opacity: 1;',
    '  transform: translateY(0) scale(1);',
    '  visibility: visible;',
    '}',
    '.panel button:focus-visible, .panel input:focus-visible {',
    '  outline: 1.5px solid var(--d-focus);',
    '  outline-offset: 1px;',
    '}',
    '.header {',
    '  height: 40px;',
    '  flex-shrink: 0;',
    '  padding: 0 12px;',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  border-bottom: 1px solid var(--d-hairline);',
    '}',
    '.brand { display: flex; align-items: center; gap: 7px; }',
    '.brand-icon {',
    '  width: 20px;',
    '  height: 20px;',
    '  border-radius: var(--d-r-chip);',
    '  border: 1px solid var(--d-hairline);',
    '  background: var(--d-seg-bg);',
    '  color: var(--d-muted);',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  flex-shrink: 0;',
    '  transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease;',
    '}',
    '.panel.open .brand-icon {',
    '  color: var(--d-accent);',
    '  background: color-mix(in srgb, var(--d-accent) 12%, transparent);',
    '  border-color: color-mix(in srgb, var(--d-accent) 34%, var(--d-hairline));',
    '}',
    '.brand-icon svg { width: 12px; height: 12px; display: block; }',
    '.title { font-size: 13px; font-weight: 600; letter-spacing: -0.01em; color: var(--d-text); line-height: 1; }',
    '.ver {',
    '  position: relative;',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-seg-bg);',
    '  padding: 2px 6px;',
    '  margin: -2px 0;',
    '  border-radius: 999px;',
    '  font-family: var(--d-font-mono);',
    '  font-size: 10px;',
    '  color: var(--d-dim);',
    '  font-variant-numeric: tabular-nums;',
    '  line-height: 1;',
    '  cursor: pointer;',
    '  transition: color 0.14s ease, background 0.14s ease, border-color 0.14s ease;',
    '}',
    '.ver:hover {',
    '  color: var(--d-text);',
    '  background: var(--d-hover-bg);',
    '  border-color: var(--d-border);',
    '}',
    '.ver.has-update {',
    '  color: var(--d-accent);',
    '  background: color-mix(in srgb, var(--d-accent) 12%, var(--d-seg-bg));',
    '  border-color: color-mix(in srgb, var(--d-accent) 34%, transparent);',
    '  padding-right: 13px;',
    '}',
    '.ver.has-update::after {',
    '  content: "";',
    '  position: absolute;',
    '  top: 50%;',
    '  right: 4px;',
    '  width: 5px;',
    '  height: 5px;',
    '  border-radius: 50%;',
    '  background: var(--d-accent);',
    '  transform: translateY(-50%);',
    '  box-shadow: 0 0 0 1.5px var(--d-dot-gap);',
    '}',
    '.update-banner {',
    '  flex-shrink: 0;',
    '  display: flex;',
    '  align-items: center;',
    '  gap: 8px;',
    '  padding: 6px 12px;',
    '  border-bottom: 1px solid var(--d-hairline);',
    '  background: color-mix(in srgb, var(--d-accent) 9%, transparent);',
    '  color: var(--d-text);',
    '  font-size: 11px;',
    '  line-height: 1.3;',
    '}',
    '.update-banner.is-hidden { display: none; }',
    '.update-banner.is-ok { background: color-mix(in srgb, var(--d-ok) 11%, transparent); }',
    '.update-banner.is-err { background: color-mix(in srgb, var(--d-err) 11%, transparent); }',
    '.update-banner-icon {',
    '  width: 14px;',
    '  height: 14px;',
    '  flex-shrink: 0;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  color: var(--d-accent);',
    '}',
    '.update-banner.is-ok .update-banner-icon { color: var(--d-ok); }',
    '.update-banner.is-err .update-banner-icon { color: var(--d-err); }',
    '.update-banner-icon svg { width: 13px; height: 13px; display: block; }',
    '.update-banner-text {',
    '  flex: 1;',
    '  min-width: 0;',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '  font-weight: 500;',
    '}',
    '.update-banner-actions {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 4px;',
    '  flex-shrink: 0;',
    '}',
    '.update-btn {',
    '  height: 22px;',
    '  padding: 0 8px;',
    '  border-radius: var(--d-r-item);',
    '  border: 1px solid color-mix(in srgb, var(--d-accent) 45%, transparent);',
    '  background: var(--d-accent);',
    '  color: var(--d-accent-fg);',
    '  font-size: 10.5px;',
    '  font-weight: 600;',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  transition: opacity 0.12s ease, filter 0.12s ease;',
    '}',
    '.update-btn:hover:not(:disabled) { filter: brightness(1.08); }',
    '.update-btn:disabled { opacity: 0.62; cursor: not-allowed; }',
    '.update-btn.is-hidden { display: none; }',
    '.update-dismiss {',
    '  width: 20px;',
    '  height: 20px;',
    '  border-radius: var(--d-r-ctrl);',
    '  border: none;',
    '  background: transparent;',
    '  color: var(--d-muted);',
    '  font-size: 14px;',
    '  line-height: 1;',
    '  cursor: pointer;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  transition: background 0.12s ease, color 0.12s ease;',
    '}',
    '.update-dismiss:hover { background: var(--d-hover-bg); color: var(--d-text); }',
    '.update-dismiss.is-hidden { display: none; }',
    '.close-btn {',
    '  width: 24px; height: 24px; border-radius: var(--d-r-ctrl);',
    '  border: none; background: transparent;',
    '  color: var(--d-muted); cursor: pointer; font-size: 16px; line-height: 1;',
    '  display: inline-flex; align-items: center; justify-content: center;',
    '  transition: background 0.12s ease, color 0.12s ease;',
    '}',
    '.close-btn:hover { background: var(--d-hover-bg); color: var(--d-text); }',
    '.tab-bar {',
    '  height: 38px;',
    '  flex-shrink: 0;',
    '  padding: 5px 12px 6px;',
    '  display: flex;',
    '  align-items: center;',
    '  border-bottom: 1px solid var(--d-hairline);',
    '}',
    '.tab-list {',
    '  width: 100%;',
    '  display: grid;',
    '  grid-template-columns: repeat(3, 1fr);',
    '  gap: 2px;',
    '  padding: 2px;',
    '  border-radius: min(var(--d-r-item), 6px);',
    '  background: var(--d-seg-bg);',
    '  border: 1px solid var(--d-seg-border);',
    '}',
    '.tab-btn {',
    '  border: none;',
    '  background: transparent;',
    '  color: var(--d-muted);',
    '  font-size: 11.5px;',
    '  font-weight: 500;',
    '  line-height: 1.2;',
    '  padding: 4px 6px;',
    '  border-radius: var(--d-r-item);',
    '  cursor: pointer;',
    '  text-align: center;',
    '  white-space: nowrap;',
    '  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;',
    '}',
    '.tab-btn:hover { color: var(--d-text); }',
    '.tab-btn.active {',
    '  background: var(--d-seg-active-bg);',
    '  color: var(--d-seg-active-text);',
    '  box-shadow: var(--d-seg-active-shadow);',
    '}',
    '.panel-body {',
    '  flex: 1;',
    '  min-height: 0;',
    '  overflow-y: auto;',
    '  padding: 8px 12px 10px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  scrollbar-width: thin;',
    '  scrollbar-color: var(--d-scrollbar) transparent;',
    '}',
    '.panel-body::-webkit-scrollbar { width: 4px; }',
    '.panel-body::-webkit-scrollbar-track { background: transparent; margin: 6px 0; }',
    '.panel-body::-webkit-scrollbar-thumb { background: var(--d-scrollbar); border-radius: 999px; }',
    '.panel-body::-webkit-scrollbar-thumb:hover { background: var(--d-scrollbar-hover); }',
    '.tab-panel {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 10px;',
    '}',
    '.tab-panel.is-hidden { display: none; }',
    '.group { display: flex; flex-direction: column; }',
    '.group-title {',
    '  font-size: 11px;',
    '  font-weight: 600;',
    '  letter-spacing: 0.02em;',
    '  color: var(--d-muted);',
    '  line-height: 1.2;',
    '  padding: 0 4px;',
    '  margin-bottom: 5px;',
    '}',
    '.group-card {',
    '  background: var(--d-card-bg);',
    '  border: 1px solid var(--d-card-border);',
    '  border-radius: var(--d-r-card);',
    '  display: flex;',
    '  flex-direction: column;',
    '}',
    '.card-row {',
    '  position: relative;',
    '  padding: 4.5px 12px;',
    '}',
    '.card-row.has-divider::before {',
    '  content: "";',
    '  position: absolute;',
    '  top: 0;',
    '  left: 12px;',
    '  right: 0;',
    '  height: 1px;',
    '  background: var(--d-divider);',
    '  pointer-events: none;',
    '}',
    '.row {',
    '  min-height: 26px;',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 8px;',
    '}',
    '.row-title {',
    '  font-size: 12.5px;',
    '  font-weight: 500;',
    '  color: var(--d-text);',
    '  line-height: 1.25;',
    '  white-space: nowrap;',
    '}',
    '.row-desc {',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  color: var(--d-dim);',
    '  line-height: 1.3;',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.preset-grid {',
    '  padding: 7px 9px;',
    '  display: grid;',
    '  grid-template-columns: repeat(4, 1fr);',
    '  gap: 5px;',
    '}',
    '.preset-btn {',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-chip-bg);',
    '  color: var(--d-muted);',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  line-height: 1.2;',
    '  padding: 6px 3px;',
    '  border-radius: var(--d-r-ctrl);',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  text-align: center;',
    '  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;',
    '}',
    '.preset-btn:hover {',
    '  color: var(--d-text);',
    '  border-color: var(--d-border);',
    '  background: var(--d-hover-bg);',
    '}',
    '.preset-btn.active {',
    '  color: var(--d-text);',
    '  font-weight: 500;',
    '  background: color-mix(in srgb, var(--d-accent) 14%, var(--d-chip-active-bg));',
    '  border-color: color-mix(in srgb, var(--d-accent) 52%, var(--d-chip-active-border));',
    '  box-shadow: inset 0 1px 0 var(--d-specular);',
    '}',
    '.showcase-grid {',
    '  padding: 8px 9px;',
    '  display: grid;',
    '  grid-template-columns: repeat(2, minmax(0, 1fr));',
    '  gap: 6px;',
    '}',
    '.showcase-card {',
    '  position: relative;',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-chip-bg);',
    '  color: var(--d-text);',
    '  padding: 0 0 7px;',
    '  border-radius: var(--d-r-ctrl);',
    '  cursor: pointer;',
    '  display: flex;',
    '  flex-direction: column;',
    '  align-items: stretch;',
    '  gap: 5px;',
    '  text-align: left;',
    '  overflow: hidden;',
    '  min-width: 0;',
    '  transition: background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;',
    '}',
    '.showcase-card:hover {',
    '  border-color: var(--d-border);',
    '  background: var(--d-hover-bg);',
    '}',
    '.showcase-card.active {',
    '  background: color-mix(in srgb, var(--d-accent) 13%, var(--d-chip-active-bg));',
    '  border-color: var(--d-accent);',
    '  box-shadow: inset 0 1px 0 var(--d-specular), 0 0 0 1px color-mix(in srgb, var(--d-accent) 24%, transparent);',
    '}',
    '.showcase-strip {',
    '  display: block;',
    '  width: 100%;',
    '  height: 5px;',
    '  opacity: 0.92;',
    '}',
    '.showcase-body {',
    '  padding: 1px 8px 0;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 3px;',
    '  min-width: 0;',
    '}',
    '.showcase-head {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 6px;',
    '  min-width: 0;',
    '}',
    '.showcase-title {',
    '  font-size: 11.5px;',
    '  font-weight: 500;',
    '  line-height: 1.25;',
    '  color: var(--d-text);',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.showcase-dots {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 2.5px;',
    '  flex-shrink: 0;',
    '}',
    '.showcase-dot {',
    '  width: 6px;',
    '  height: 6px;',
    '  border-radius: 50%;',
    '  border: 1px solid var(--d-swatch-border);',
    '}',
    '.showcase-sub {',
    '  font-size: 10px;',
    '  line-height: 1.25;',
    '  color: var(--d-muted);',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.theme-block { padding: 8px 12px; }',
    '.theme-grid {',
    '  display: grid;',
    '  grid-template-columns: repeat(3, 1fr);',
    '  gap: 8px;',
    '}',
    '.theme-card {',
    '  border: none;',
    '  background: transparent;',
    '  padding: 0;',
    '  cursor: pointer;',
    '  display: flex;',
    '  flex-direction: column;',
    '  align-items: center;',
    '  gap: 4px;',
    '  border-radius: var(--d-r-ctrl);',
    '}',
    '.theme-thumb {',
    '  width: 100%;',
    '  height: 36px;',
    '  border-radius: var(--d-r-ctrl);',
    '  border: 1.5px solid var(--d-card-border);',
    '  overflow: hidden;',
    '  display: flex;',
    '  background: var(--tp-canvas);',
    '  transition: border-color 0.15s ease, box-shadow 0.15s ease;',
    '}',
    '.theme-card:hover:not(.active) .theme-thumb {',
    '  border-color: var(--d-border);',
    '}',
    '.theme-card.active .theme-thumb {',
    '  border-color: var(--d-accent);',
    '  box-shadow: 0 0 0 1px color-mix(in srgb, var(--d-accent) 26%, transparent);',
    '}',
    '.theme-thumb-side {',
    '  width: 24%;',
    '  height: 100%;',
    '  background: var(--tp-sidebar);',
    '  border-right: 1px solid var(--tp-border);',
    '  padding: 5px 4px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 3px;',
    '}',
    '.theme-thumb-dot {',
    '  width: 5px;',
    '  height: 5px;',
    '  border-radius: 50%;',
    '  background: var(--tp-bar1);',
    '}',
    '.theme-thumb-main {',
    '  position: relative;',
    '  flex: 1;',
    '  min-width: 0;',
    '  height: 100%;',
    '  background: var(--tp-surface);',
    '  padding: 5px 6px 4px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  justify-content: space-between;',
    '}',
    '.theme-thumb-bars {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 3px;',
    '}',
    '.theme-thumb-bar {',
    '  height: 4px;',
    '  border-radius: 2px;',
    '}',
    '.theme-thumb-bar.b1 { width: 76%; background: var(--tp-bar1); }',
    '.theme-thumb-bar.b2 { width: 52%; background: var(--tp-bar2); }',
    '.theme-thumb-accent {',
    '  height: 4px;',
    '  width: 36%;',
    '  border-radius: 999px;',
    '  background: var(--tp-primary, var(--d-accent));',
    '  box-shadow: 0 0 6px color-mix(in srgb, var(--tp-primary, var(--d-accent)) 55%, transparent);',
    '}',
    '.theme-name {',
    '  font-size: 11px;',
    '  font-weight: 500;',
    '  color: var(--d-muted);',
    '  line-height: 1.2;',
    '  transition: color 0.14s ease;',
    '}',
    '.theme-card:hover .theme-name { color: var(--d-text); }',
    '.theme-card.active .theme-name { color: var(--d-text); }',
    '.seg {',
    '  display: grid;',
    '  grid-auto-flow: column;',
    '  grid-auto-columns: 1fr;',
    '  gap: 2px;',
    '  padding: 2px;',
    '  border-radius: min(var(--d-r-item), 6px);',
    '  background: var(--d-seg-bg);',
    '  border: 1px solid var(--d-seg-border);',
    '  flex-shrink: 0;',
    '}',
    '.seg.seg-full { width: 100%; }',
    '.seg-btn {',
    '  min-width: 40px;',
    '  border: none;',
    '  background: transparent;',
    '  color: var(--d-muted);',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  line-height: 1.2;',
    '  padding: 4px 6px;',
    '  border-radius: var(--d-r-item);',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  text-align: center;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  gap: 4px;',
    '  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;',
    '}',
    '.seg.seg-full .seg-btn { min-width: 0; padding: 4px 4px; }',
    '.seg-btn:hover { color: var(--d-text); }',
    '.seg-btn.active {',
    '  background: var(--d-seg-active-bg);',
    '  color: var(--d-seg-active-text);',
    '  box-shadow: var(--d-seg-active-shadow);',
    '  font-weight: 500;',
    '}',
    '.corner-ico { width: 12px; height: 12px; flex-shrink: 0; display: block; opacity: 0.85; }',
    '.seg-btn.active .corner-ico { opacity: 1; }',
    '.swatch-wrap { display: flex; align-items: center; gap: 5px; }',
    '.swatch-name {',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  color: var(--d-dim);',
    '  min-width: 40px;',
    '  text-align: right;',
    '  line-height: 1.2;',
    '  font-variant-numeric: tabular-nums;',
    '}',
    '.swatch-name.is-hex {',
    '  font-family: var(--d-font-mono);',
    '  font-size: 10px;',
    '  color: var(--d-muted);',
    '}',
    '.swatch-clear {',
    '  width: 16px;',
    '  height: 16px;',
    '  padding: 0;',
    '  border: 1px solid var(--d-card-border);',
    '  border-radius: 50%;',
    '  background: var(--d-seg-bg);',
    '  color: var(--d-muted);',
    '  font-size: 11px;',
    '  line-height: 1;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  cursor: pointer;',
    '  flex-shrink: 0;',
    '  transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;',
    '}',
    '.swatch-clear:hover { background: var(--d-hover-bg); color: var(--d-text); border-color: var(--d-border); }',
    '.swatch-clear.is-hidden { display: none; }',
    '.swatches { display: flex; align-items: center; gap: 2px; }',
    '.swatch-dot {',
    '  width: 24px;',
    '  height: 24px;',
    '  border-radius: 50%;',
    '  border: none;',
    '  background: transparent;',
    '  padding: 0;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  cursor: pointer;',
    '  flex-shrink: 0;',
    '}',
    '.swatch-pip {',
    '  width: 14px;',
    '  height: 14px;',
    '  border-radius: 50%;',
    '  background: var(--swatch-color);',
    '  border: 1px solid var(--d-swatch-border);',
    '  transition: transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.14s ease;',
    '  pointer-events: none;',
    '}',
    '.swatch-dot[data-accent-key="cobalt"] { --swatch-color: #3B82F6; }',
    '.swatch-dot[data-accent-key="iris"] { --swatch-color: #8B5CF6; }',
    '.swatch-dot[data-accent-key="amber"] { --swatch-color: #F59E0B; }',
    '.swatch-dot[data-accent-key="mono"] { --swatch-color: #E2E8F0; }',
    ':host([data-theme="warm"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #D97757; }',
    ':host([data-theme="forest"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #10B981; }',
    ':host([data-theme="light"]) .swatch-dot[data-accent-key="cobalt"], :host([data-theme="paper"]) .swatch-dot[data-accent-key="cobalt"], :host([data-effective-light="1"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #2563EB; }',
    ':host([data-theme="light"]) .swatch-dot[data-accent-key="iris"], :host([data-theme="paper"]) .swatch-dot[data-accent-key="iris"], :host([data-effective-light="1"]) .swatch-dot[data-accent-key="iris"] { --swatch-color: #7C3AED; }',
    ':host([data-theme="light"]) .swatch-dot[data-accent-key="amber"], :host([data-theme="paper"]) .swatch-dot[data-accent-key="amber"], :host([data-effective-light="1"]) .swatch-dot[data-accent-key="amber"] { --swatch-color: #D97706; }',
    ':host([data-theme="light"]) .swatch-dot[data-accent-key="mono"], :host([data-theme="paper"]) .swatch-dot[data-accent-key="mono"], :host([data-effective-light="1"]) .swatch-dot[data-accent-key="mono"] { --swatch-color: #1E293B; }',
    ':host([data-theme="washi"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #F67D62; }',
    ':host([data-theme="washi-light"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #B03016; }',
    ':host([data-theme="eclipse"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #F2BF4E; }',
    ':host([data-theme="eclipse-light"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #236479; }',
    ':host([data-theme="impasto"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #D4AE5E; }',
    ':host([data-theme="starvault"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #A78BFA; }',
    ':host([data-theme="astra"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #D6493F; }',
    ':host([data-theme="astra-light"]) .swatch-dot[data-accent-key="cobalt"] { --swatch-color: #B93A32; }',
    '.swatch-custom-slot {',
    '  position: relative;',
    '  width: 24px;',
    '  height: 24px;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  flex-shrink: 0;',
    '}',
    '.swatch-dot.swatch-custom .swatch-pip {',
    '  background: var(--swatch-custom-bg, conic-gradient(from 0deg, #F87171, #FBBF24, #34D399, #60A5FA, #A78BFA, #F472B6, #F87171));',
    '}',
    '.color-picker-input {',
    '  position: absolute;',
    '  inset: 0;',
    '  width: 100%;',
    '  height: 100%;',
    '  margin: 0;',
    '  padding: 0;',
    '  border: 0;',
    '  opacity: 0;',
    '  cursor: pointer;',
    '}',
    '.swatch-dot:hover .swatch-pip, .swatch-custom-slot:hover .swatch-pip { transform: scale(1.12); }',
    '.swatch-dot.active .swatch-pip {',
    '  box-shadow: 0 0 0 2px var(--d-dot-gap), 0 0 0 3.5px var(--d-swatch-ring);',
    '}',
    '.toggle-row {',
    '  min-height: 30px;',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 10px;',
    '  cursor: pointer;',
    '  user-select: none;',
    '}',
    '.toggle-text {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 2px;',
    '  flex: 1;',
    '  min-width: 0;',
    '}',
    '.switch {',
    '  position: relative;',
    '  width: 30px;',
    '  height: 17px;',
    '  border-radius: var(--d-r-switch);',
    '  border: 1px solid var(--d-switch-off-border);',
    '  background: var(--d-switch-off);',
    '  flex-shrink: 0;',
    '  cursor: pointer;',
    '  padding: 0;',
    '  transition: background 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);',
    '}',
    '.switch::after {',
    '  content: "";',
    '  position: absolute;',
    '  top: 1px;',
    '  left: 1px;',
    '  width: 13px;',
    '  height: 13px;',
    '  border-radius: var(--d-r-thumb);',
    '  background: var(--d-switch-thumb-off);',
    '  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.24);',
    '  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), background 0.18s ease;',
    '}',
    '.switch[aria-checked="true"] {',
    '  background: color-mix(in srgb, var(--d-accent) 85%, var(--d-bg-opaque));',
    '  border-color: color-mix(in srgb, var(--d-accent) 92%, transparent);',
    '}',
    ':host([data-theme="light"]) .switch[aria-checked="true"], :host([data-effective-light="1"]) .switch[aria-checked="true"] {',
    '  background: color-mix(in srgb, var(--d-accent) 85%, var(--d-bg-opaque));',
    '  border-color: var(--d-accent);',
    '}',
    '.switch[aria-checked="true"]::after {',
    '  transform: translateX(13px);',
    '  background: var(--d-accent-fg);',
    '}',
    '.sub-collapse {',
    '  display: grid;',
    '  grid-template-rows: 1fr;',
    '  opacity: 1;',
    '  transition: grid-template-rows 0.22s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.18s ease, margin-top 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);',
    '}',
    '.sub-collapse.collapsed {',
    '  grid-template-rows: 0fr;',
    '  opacity: 0;',
    '  pointer-events: none;',
    '}',
    '.sub-collapse.sub-collapse-row.collapsed {',
    '  margin-top: -5px;',
    '}',
    '.sub-collapse-inner {',
    '  min-height: 0;',
    '  overflow: hidden;',
    '}',
    '.aura-sub-box {',
    '  padding: 1px 12px 7px;',
    '}',
    '.sub-indent {',
    '  padding-left: 10px;',
    '  border-left: 1px solid var(--d-indent-line);',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 5px;',
    '}',
    '.slider-row {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 2px;',
    '}',
    '.slider-head {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 8px;',
    '}',
    '.slider-val {',
    '  font-family: var(--d-font-mono);',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  color: var(--d-dim);',
    '  font-variant-numeric: tabular-nums;',
    '  text-align: right;',
    '  transition: color 0.12s ease;',
    '}',
    '.slider-row.is-dragging .slider-val {',
    '  color: var(--d-text);',
    '}',
    '.slider {',
    '  -webkit-appearance: none;',
    '  appearance: none;',
    '  width: 100%;',
    '  height: 18px;',
    '  margin: 0;',
    '  padding: 0;',
    '  border-radius: 4px;',
    '  background: transparent;',
    '  outline: none;',
    '  cursor: pointer;',
    '}',
    '.slider::-webkit-slider-runnable-track {',
    '  height: 3px;',
    '  border-radius: 999px;',
    '  background: linear-gradient(to right, var(--d-slider-fill) 0%, var(--d-slider-fill) var(--pct, 50%), var(--d-track) var(--pct, 50%), var(--d-track) 100%);',
    '}',
    '.slider::-moz-range-track {',
    '  height: 3px;',
    '  border-radius: 999px;',
    '  background: linear-gradient(to right, var(--d-slider-fill) 0%, var(--d-slider-fill) var(--pct, 50%), var(--d-track) var(--pct, 50%), var(--d-track) 100%);',
    '}',
    '.slider::-webkit-slider-thumb {',
    '  -webkit-appearance: none;',
    '  appearance: none;',
    '  width: 12px;',
    '  height: 12px;',
    '  margin-top: -4.5px;',
    '  border-radius: 50%;',
    '  background: var(--d-thumb-bg);',
    '  border: 1.5px solid var(--d-thumb-border);',
    '  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.36);',
    '  cursor: pointer;',
    '  transition: transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.14s ease;',
    '}',
    '.slider:hover::-webkit-slider-thumb, .slider:active::-webkit-slider-thumb {',
    '  transform: scale(1.15);',
    '}',
    '.slider::-moz-range-thumb {',
    '  width: 12px;',
    '  height: 12px;',
    '  border-radius: 50%;',
    '  background: var(--d-thumb-bg);',
    '  border: 1.5px solid var(--d-thumb-border);',
    '  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.36);',
    '  cursor: pointer;',
    '  transition: transform 0.14s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.14s ease;',
    '}',
    '.slider:hover::-moz-range-thumb, .slider:active::-moz-range-thumb {',
    '  transform: scale(1.15);',
    '}',
    '.tone-block {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 6px;',
    '  padding: 7px 12px 8px;',
    '}',
    '.tone-header {',
    '  display: flex;',
    '  align-items: flex-start;',
    '  justify-content: space-between;',
    '  gap: 8px;',
    '}',
    '.tone-title-wrap {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 2px;',
    '  min-width: 0;',
    '}',
    '.tone-active-name {',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  color: var(--d-dim);',
    '  line-height: 1.25;',
    '  text-align: right;',
    '  white-space: nowrap;',
    '  flex-shrink: 0;',
    '}',
    '.tone-dots {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 2px;',
    '}',
    '.mascot-block {',
    '  padding: 8px 12px 9px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 7px;',
    '}',
    '.mascot-block .seg.seg-full {',
    '  grid-template-columns: repeat(3, 1fr);',
    '  grid-auto-flow: row;',
    '  grid-auto-columns: auto;',
    '}',
    '.mascot-head {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 8px;',
    '  min-height: 18px;',
    '}',
    '.mascot-label-wrap { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }',
    '.mascot-badge {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  height: 16px;',
    '  padding: 0 6px;',
    '  border-radius: 999px;',
    '  font-size: 10px;',
    '  font-weight: 500;',
    '  font-variant-numeric: tabular-nums;',
    '  line-height: 1;',
    '  white-space: nowrap;',
    '  background: color-mix(in srgb, var(--d-accent) 16%, var(--d-seg-bg));',
    '  border: 1px solid color-mix(in srgb, var(--d-accent) 34%, transparent);',
    '  color: var(--d-text);',
    '}',
    '.mascot-badge.is-hidden { display: none; }',
    '.mascot-roles {',
    '  display: grid;',
    '  grid-template-columns: repeat(5, 1fr);',
    '  gap: 4px;',
    '}',
    '.role-chip {',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-chip-bg);',
    '  color: var(--d-dim);',
    '  font-size: 10.5px;',
    '  font-weight: 400;',
    '  line-height: 1;',
    '  padding: 5px 2px;',
    '  border-radius: var(--d-r-chip);',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  gap: 4px;',
    '  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;',
    '}',
    '.role-chip:hover {',
    '  color: var(--d-text);',
    '  border-color: var(--d-border);',
    '}',
    '.role-chip.active {',
    '  color: var(--d-text);',
    '  background: var(--d-chip-active-bg);',
    '  border-color: var(--d-chip-active-border);',
    '  font-weight: 500;',
    '}',
    '.role-dot {',
    '  width: 6px;',
    '  height: 6px;',
    '  border-radius: 50%;',
    '  background: var(--role-dot, var(--d-accent));',
    '  opacity: 0.4;',
    '  flex-shrink: 0;',
    '  transition: opacity 0.14s ease;',
    '}',
    '.role-chip.active .role-dot { opacity: 1; }',
    '.role-chip[data-role="c"] { --role-dot: #d97757; }',
    '.role-chip[data-role="k"] { --role-dot: #947fd6; }',
    '.role-chip[data-role="d"] { --role-dot: #d7dfef; }',
    '.role-chip[data-role="w"] { --role-dot: #4e6fff; }',
    '.role-chip[data-role="m"] { --role-dot: #f2b84b; }',
    ':host([data-theme="light"]) .role-chip[data-role="d"], :host([data-effective-light="1"]) .role-chip[data-role="d"] { --role-dot: #64748B; }',
    '.habitat-block {',
    '  padding: 8px 12px 9px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 6px;',
    '}',
    '.habitat-grid {',
    '  display: grid;',
    '  grid-template-columns: repeat(5, 1fr);',
    '  gap: 4px;',
    '}',
    '.habitat-chip {',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-chip-bg);',
    '  color: var(--d-muted);',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  line-height: 1.2;',
    '  padding: 5px 2px;',
    '  border-radius: var(--d-r-chip);',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  text-align: center;',
    '  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;',
    '}',
    '.habitat-chip:hover {',
    '  color: var(--d-text);',
    '  border-color: var(--d-border);',
    '  background: var(--d-hover-bg);',
    '}',
    '.habitat-chip.active {',
    '  color: var(--d-text);',
    '  font-weight: 500;',
    '  background: color-mix(in srgb, var(--d-accent) 14%, var(--d-chip-active-bg));',
    '  border-color: color-mix(in srgb, var(--d-accent) 48%, var(--d-chip-active-border));',
    '}',
    '.action-block {',
    '  padding: 8px 12px 9px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 6px;',
    '}',
    '.action-grid {',
    '  display: grid;',
    '  grid-template-columns: repeat(5, 1fr);',
    '  gap: 4px;',
    '}',
    '.action-chip {',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-chip-bg);',
    '  color: var(--d-text);',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  line-height: 1.2;',
    '  padding: 5px 2px;',
    '  border-radius: var(--d-r-chip);',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  text-align: center;',
    '  transition: background 0.14s ease, border-color 0.14s ease, transform 0.1s ease, opacity 0.14s ease;',
    '}',
    '.action-chip:hover:not(:disabled) {',
    '  background: color-mix(in srgb, var(--d-accent) 12%, var(--d-hover-bg));',
    '  border-color: color-mix(in srgb, var(--d-accent) 40%, var(--d-border));',
    '}',
    '.action-chip:active:not(:disabled) { transform: scale(0.96); }',
    '.action-chip:disabled {',
    '  opacity: 0.38;',
    '  cursor: not-allowed;',
    '}',
    '.import-bar {',
    '  flex-shrink: 0;',
    '  border-top: 1px solid var(--d-hairline);',
    '  background: var(--d-card-bg);',
    '}',
    '.import-bar.collapsed { border-top-color: transparent; }',
    '.import-bar-box {',
    '  padding: 7px 12px;',
    '  display: flex;',
    '  align-items: center;',
    '  gap: 5px;',
    '}',
    '.import-input {',
    '  flex: 1;',
    '  min-width: 0;',
    '  height: 24px;',
    '  padding: 0 8px;',
    '  border-radius: var(--d-r-item);',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-input-bg);',
    '  color: var(--d-text);',
    '  font-size: 11px;',
    '  font-family: var(--d-font-mono);',
    '  outline: none;',
    '}',
    '.import-input::placeholder { color: var(--d-dim); font-family: var(--d-font-sans); }',
    '.import-input:focus { border-color: var(--d-accent); }',
    '.import-file-input { display: none; }',
    '.import-mini-btn {',
    '  height: 24px;',
    '  padding: 0 8px;',
    '  border-radius: var(--d-r-item);',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-seg-bg);',
    '  color: var(--d-text);',
    '  font-size: 11px;',
    '  font-weight: 500;',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  flex-shrink: 0;',
    '  transition: background 0.12s ease, border-color 0.12s ease;',
    '}',
    '.import-mini-btn:hover { background: var(--d-hover-bg); border-color: var(--d-border); }',
    '.import-apply-btn {',
    '  background: color-mix(in srgb, var(--d-accent) 22%, var(--d-seg-bg));',
    '  border-color: color-mix(in srgb, var(--d-accent) 44%, var(--d-card-border));',
    '}',
    '.footer {',
    '  height: 38px;',
    '  flex-shrink: 0;',
    '  padding: 0 12px;',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 8px;',
    '  border-top: 1px solid var(--d-hairline);',
    '}',
    '.footer-actions {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 2px;',
    '  flex-shrink: 0;',
    '}',
    '.footer-btn {',
    '  border: 1px solid transparent;',
    '  background: transparent;',
    '  color: var(--d-muted);',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  padding: 2px 6px;',
    '  border-radius: var(--d-r-item);',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '  flex-shrink: 0;',
    '  transition: color 0.14s ease, background 0.14s ease, border-color 0.14s ease;',
    '}',
    '.footer-btn:hover:not(:disabled) { color: var(--d-text); background: var(--d-hover-bg); }',
    '.footer-btn:disabled { opacity: 0.62; cursor: not-allowed; }',
    '.footer-btn.is-active {',
    '  color: var(--d-text);',
    '  background: var(--d-seg-active-bg);',
    '  border-color: var(--d-card-border);',
    '}',
    '.footer-btn.has-update { color: var(--d-accent); }',
    '.footer-btn.has-update::after {',
    '  content: "";',
    '  width: 5px;',
    '  height: 5px;',
    '  border-radius: 50%;',
    '  background: var(--d-accent);',
    '  display: inline-block;',
    '  margin-left: 4px;',
    '  vertical-align: middle;',
    '}',
    '.reset-btn { margin-left: -6px; }',
    '.reset-btn.is-confirm {',
    '  color: var(--d-warn);',
    '  background: color-mix(in srgb, var(--d-warn) 12%, transparent);',
    '  border-color: color-mix(in srgb, var(--d-warn) 36%, transparent);',
    '  font-weight: 500;',
    '}',
    '.meta-hint {',
    '  font-size: 11px;',
    '  font-weight: 400;',
    '  color: var(--d-dim);',
    '  font-variant-numeric: tabular-nums;',
    '  font-family: var(--d-font-mono);',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '  text-align: right;',
    '  transition: color 0.14s ease;',
    '}',
    '.meta-hint.is-ok {',
    '  font-family: var(--d-font-sans);',
    '  color: var(--d-ok);',
    '}',
    '.meta-hint.is-err {',
    '  font-family: var(--d-font-sans);',
    '  color: var(--d-err);',
    '}',
    '.bg-mode-block {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 6px;',
    '  padding: 2px 0;',
    '}',
    '.wallpaper-drop {',
    '  position: relative;',
    '  border: 1px dashed var(--d-border);',
    '  border-radius: var(--d-r-ctrl);',
    '  background: var(--d-input-bg);',
    '  min-height: 76px;',
    '  overflow: hidden;',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '  cursor: pointer;',
    '  transition: border-color 0.15s ease, background 0.15s ease;',
    '}',
    '.wallpaper-drop:hover, .wallpaper-drop.is-dragover {',
    '  border-color: var(--d-accent);',
    '  background: color-mix(in srgb, var(--d-accent) 8%, var(--d-input-bg));',
    '}',
    '.wallpaper-thumb {',
    '  width: 100%;',
    '  height: 82px;',
    '  object-fit: cover;',
    '  display: block;',
    '}',
    '.wallpaper-thumb.is-hidden { display: none; }',
    '.wallpaper-empty {',
    '  padding: 12px 10px;',
    '  display: flex;',
    '  flex-direction: column;',
    '  align-items: center;',
    '  gap: 3px;',
    '  text-align: center;',
    '}',
    '.wallpaper-empty.is-hidden { display: none; }',
    '.wallpaper-empty-title {',
    '  font-size: 11.5px;',
    '  font-weight: 500;',
    '  color: var(--d-text);',
    '}',
    '.wallpaper-empty-sub {',
    '  font-size: 10px;',
    '  color: var(--d-dim);',
    '}',
    '.wallpaper-actions {',
    '  display: flex;',
    '  align-items: center;',
    '  gap: 6px;',
    '  margin-top: 2px;',
    '}',
    '.wallpaper-btn {',
    '  flex: 1;',
    '  height: 24px;',
    '  padding: 0 8px;',
    '  border-radius: var(--d-r-item);',
    '  border: 1px solid var(--d-card-border);',
    '  background: var(--d-seg-bg);',
    '  color: var(--d-text);',
    '  font-size: 11px;',
    '  font-weight: 500;',
    '  cursor: pointer;',
    '  transition: background 0.12s ease, border-color 0.12s ease, opacity 0.12s ease;',
    '}',
    '.wallpaper-btn:hover:not(:disabled) { background: var(--d-hover-bg); border-color: var(--d-border); }',
    '.wallpaper-btn:disabled { opacity: 0.42; cursor: not-allowed; }',
    '.wallpaper-btn-clear { flex: 0 0 auto; color: var(--d-muted); }',
    '.wallpaper-file-input { display: none; }',
    '.palette-strip {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  gap: 8px;',
    '  padding: 4px 0 2px;',
    '}',
    '.palette-strip.is-hidden { display: none; }',
    '.palette-dots {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 5px;',
    '}',
    '.palette-dot {',
    '  width: 14px;',
    '  height: 14px;',
    '  border-radius: 50%;',
    '  border: 1px solid var(--d-swatch-border);',
    '  flex-shrink: 0;',
    '}',
    '.palette-mode-badge {',
    '  font-size: 10px;',
    '  font-weight: 500;',
    '  color: var(--d-muted);',
    '  padding: 2px 6px;',
    '  border-radius: 999px;',
    '  background: var(--d-seg-bg);',
    '  border: 1px solid var(--d-card-border);',
    '  white-space: nowrap;',
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  *, *::before, *::after {',
    '    transition-duration: 0.001ms !important;',
    '    animation-duration: 0.001ms !important;',
    '  }',
    '}'
  ].join('\n');

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createButtonBuckets() {
    return {
      theme: {},
      accent: {},
      corners: {},
      bubbleStyle: {},
      bgMode: {},
      bgTone: {},
      fontFamily: {},
      readingWidth: {},
      surfaceBlur: {},
      auraScope: {},
      auraSpeed: {},
      auraTone: {},
      chatRipple: {},
      rippleStyle: {},
      rippleCharset: {},
      rippleScope: {},
      rippleDensity: {},
      rippleSpeed: {},
      reducedMotion: {},
      mascot: {},
      mascotHabitat: {}
    };
  }

  function setCollapseState(wrap, inner, visible) {
    if (!wrap) return;
    wrap.classList.toggle('collapsed', !visible);
    wrap.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (inner) {
      if ('inert' in inner) {
        inner.inert = !visible;
      } else if (!visible) {
        inner.setAttribute('inert', '');
      } else {
        inner.removeAttribute('inert');
      }
    }
  }

  function bindRadiogroupNav(groupEl, entries, onSelect) {
    groupEl.setAttribute('role', 'radiogroup');
    groupEl.addEventListener('keydown', function(e) {
      var k = e.key;
      var idx = -1;
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].btn === e.target || entries[i].btn.contains(e.target)) {
          idx = i;
          break;
        }
      }
      if (idx === -1) return;
      var nextIdx = -1;
      if (k === 'ArrowRight' || k === 'ArrowDown') {
        nextIdx = (idx + 1) % entries.length;
      } else if (k === 'ArrowLeft' || k === 'ArrowUp') {
        nextIdx = (idx - 1 + entries.length) % entries.length;
      } else if (k === 'Home') {
        nextIdx = 0;
      } else if (k === 'End') {
        nextIdx = entries.length - 1;
      }
      if (nextIdx === -1) return;
      e.preventDefault();
      e.stopPropagation();
      var target = entries[nextIdx];
      entries.forEach(function(entry, j) {
        var active = j === nextIdx;
        entry.btn.tabIndex = active ? 0 : -1;
        entry.btn.setAttribute('aria-checked', active ? 'true' : 'false');
        entry.btn.classList.toggle('active', active);
      });
      try {
        target.btn.focus({ preventScroll: true });
      } catch (err) {
        target.btn.focus();
      }
      onSelect(target.item);
    });
  }

  exports.createSettingsDrawer = function(opts) {
    var options = opts || {};
    var getConfig = typeof options.getConfig === 'function' ? options.getConfig : function() { return {}; };
    var onPreviewConfig = typeof options.onPreviewConfig === 'function' ? options.onPreviewConfig : null;
    var onPatchConfig = typeof options.onPatchConfig === 'function' ? options.onPatchConfig : function() {};
    var onResetConfig = typeof options.onResetConfig === 'function' ? options.onResetConfig : function() {};
    var onSetWallpaper = typeof options.onSetWallpaper === 'function' ? options.onSetWallpaper : null;
    var onClearWallpaper = typeof options.onClearWallpaper === 'function' ? options.onClearWallpaper : null;
    var getWallpaperAsset = typeof options.getWallpaperAsset === 'function' ? options.getWallpaperAsset : function() { return { id: '', dataUrl: '' }; };
    var onMascotAction = typeof options.onMascotAction === 'function' ? options.onMascotAction : null;
    var onCheckUpdate = typeof options.onCheckUpdate === 'function' ? options.onCheckUpdate : null;
    var onApplyUpdate = typeof options.onApplyUpdate === 'function' ? options.onApplyUpdate : null;
    var version = options.version || (typeof __AGY_GUISE_BOOTSTRAP__ !== 'undefined' && __AGY_GUISE_BOOTSTRAP__.version) || '0.6.0';
    var updateState = options.updateState || null;
    var updateDismissedTag = '';
    var manualCheckPending = false;

    var host = null;
    var shadow = null;
    var panel = null;
    var panelBody = null;
    var tabButtons = {};
    var tabPanels = {};
    var activeTab = 'appearance';

    var auraSubWrap = null;
    var auraSubInner = null;
    var rippleSubWrap = null;
    var rippleSubInner = null;
    var rippleCharsetWrap = null;
    var rippleCharsetInner = null;
    var rippleInteractiveOnlyWrap = null;
    var rippleInteractiveOnlyInner = null;
    var auraToneWrap = null;
    var auraToneInner = null;
    var pulseSubWrap = null;
    var pulseSubInner = null;

    var bgWallpaperWrap = null;
    var bgWallpaperInner = null;
    var bgCommonWrap = null;
    var bgCommonInner = null;
    var bgBlurWrap = null;
    var bgBlurInner = null;
    var bgAdaptiveSubWrap = null;
    var bgAdaptiveSubInner = null;
    var bgWallpaperFileInput = null;
    var bgWallpaperDropEl = null;
    var bgWallpaperThumbEl = null;
    var bgWallpaperEmptyEl = null;
    var bgWallpaperPickBtn = null;
    var bgWallpaperClearBtn = null;
    var bgPaletteRowEl = null;
    var bgPaletteDotsEl = [];
    var bgPaletteModeEl = null;

    var accentNameEl = null;
    var accentClearBtn = null;
    var customAccentBtn = null;
    var customAccentPip = null;
    var customAccentInput = null;
    var auraToneNameEl = null;
    var mascotBadgeEl = null;
    var habitatNameEl = null;
    var mascotActionHintEl = null;

    var importBarWrap = null;
    var importBarInner = null;
    var importInput = null;
    var importFileInput = null;
    var importBtn = null;
    var checkUpdateBtn = null;
    var exportBtn = null;
    var resetBtn = null;
    var metaHintEl = null;
    var verBtn = null;
    var updateBannerEl = null;
    var updateBannerTextEl = null;
    var updateApplyBtn = null;
    var updateDismissBtn = null;

    var isOpen = false;
    var importOpen = false;
    var currentConfig = {};
    var buttonsByKey = createButtonBuckets();
    var presetButtons = {};
    var showcaseButtons = {};
    var mascotRoleButtons = {};
    var mascotActionButtons = {};
    var switchesByKey = {};
    var switchDefaults = {};
    var slidersByKey = {};
    var sliderTimers = {};
    var customAccentTimer = 0;
    var resetStage = 'idle';
    var resetTimer = 0;
    var footerStatusTimer = 0;
    var footerStatusActive = false;
    var mounted = false;

    function clearSliderTimers() {
      Object.keys(sliderTimers).forEach(function(k) {
        if (sliderTimers[k]) {
          clearTimeout(sliderTimers[k]);
          sliderTimers[k] = 0;
        }
      });
      if (customAccentTimer) {
        clearTimeout(customAccentTimer);
        customAccentTimer = 0;
      }
    }

    function clearResetTimer() {
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = 0;
      }
    }

    function clearFooterStatusTimer() {
      if (footerStatusTimer) {
        clearTimeout(footerStatusTimer);
        footerStatusTimer = 0;
      }
    }

    function renderFooterHint() {
      if (!metaHintEl || footerStatusActive) return;
      metaHintEl.textContent = DEFAULT_HINT;
      metaHintEl.classList.remove('is-ok', 'is-err');
    }

    function showFooterStatus(text, kind, durationMs) {
      if (!metaHintEl) return;
      clearFooterStatusTimer();
      footerStatusActive = true;
      metaHintEl.textContent = text;
      metaHintEl.classList.remove('is-ok', 'is-err');
      metaHintEl.classList.add(kind === 'err' ? 'is-err' : 'is-ok');
      footerStatusTimer = setTimeout(function() {
        footerStatusTimer = 0;
        footerStatusActive = false;
        renderFooterHint();
      }, durationMs || 1600);
    }

    function normalizeUpdateVer(raw) {
      var s = raw ? String(raw).trim() : '';
      return s.replace(/^v/i, '');
    }

    function syncUpdateBanner() {
      if (!verBtn || !updateBannerEl) return;
      var st = updateState && updateState.status ? updateState.status : 'idle';
      var hasUpdate = Boolean(updateState && updateState.hasUpdate);
      var latestLabel = normalizeUpdateVer((updateState && (updateState.latestVersion || updateState.tag)) || '');
      var installedLabel = normalizeUpdateVer((updateState && (updateState.installedVersion || updateState.latestVersion || updateState.tag)) || '');
      var tagKey = (updateState && (updateState.tag || updateState.latestVersion)) || '';

      verBtn.classList.toggle('has-update', hasUpdate);
      if (st === 'checking') {
        verBtn.title = '正在检查更新...';
      } else if (hasUpdate && latestLabel) {
        verBtn.title = '发现新版本 v' + latestLabel + '（点击重新检查）';
      } else {
        verBtn.title = '点击检查更新';
      }

      if (checkUpdateBtn) {
        checkUpdateBtn.classList.toggle('has-update', hasUpdate);
        if (st === 'checking') {
          checkUpdateBtn.disabled = true;
          checkUpdateBtn.textContent = '检查中...';
          checkUpdateBtn.title = '正在检查更新...';
        } else {
          checkUpdateBtn.disabled = false;
          checkUpdateBtn.textContent = '检查更新';
          checkUpdateBtn.title = hasUpdate && latestLabel ? ('发现新版本 v' + latestLabel) : '检查新版本';
        }
      }

      var dismissed = Boolean(tagKey && updateDismissedTag && updateDismissedTag === tagKey) ||
        Boolean(!tagKey && updateDismissedTag === '__dismissed__');

      updateBannerEl.classList.remove('is-busy', 'is-ok', 'is-err');

      if (st === 'updating') {
        updateBannerEl.classList.remove('is-hidden');
        updateBannerEl.classList.add('is-busy');
        updateBannerTextEl.textContent = latestLabel ? ('正在更新至 v' + latestLabel + '...') : '正在下载并应用更新...';
        updateApplyBtn.classList.remove('is-hidden');
        updateApplyBtn.disabled = true;
        updateApplyBtn.textContent = '更新中...';
        updateDismissBtn.classList.add('is-hidden');
        return;
      }

      if (st === 'restarting') {
        updateBannerEl.classList.remove('is-hidden');
        updateBannerEl.classList.add('is-ok');
        updateBannerTextEl.textContent = installedLabel
          ? ('已更新至 v' + installedLabel + '，插件即将重启生效')
          : '已更新，插件即将重启生效';
        updateApplyBtn.classList.add('is-hidden');
        updateDismissBtn.classList.add('is-hidden');
        return;
      }

      if (st === 'error' && !dismissed && (hasUpdate || (updateState && updateState.error))) {
        updateBannerEl.classList.remove('is-hidden');
        updateBannerEl.classList.add('is-err');
        updateBannerTextEl.textContent = updateState.error ? ('更新出错: ' + updateState.error) : '检查或应用更新失败';
        if (hasUpdate) {
          updateApplyBtn.classList.remove('is-hidden');
          updateApplyBtn.disabled = false;
          updateApplyBtn.textContent = '重试更新';
        } else {
          updateApplyBtn.classList.add('is-hidden');
        }
        updateDismissBtn.classList.remove('is-hidden');
        return;
      }

      if ((st === 'available' || (hasUpdate && st !== 'up-to-date' && st !== 'idle')) && !dismissed) {
        updateBannerEl.classList.remove('is-hidden');
        updateBannerTextEl.textContent = latestLabel ? ('发现新版本 v' + latestLabel) : '发现新版本';
        updateApplyBtn.classList.remove('is-hidden');
        updateApplyBtn.disabled = false;
        updateApplyBtn.textContent = '一键更新';
        updateDismissBtn.classList.remove('is-hidden');
        return;
      }

      updateBannerEl.classList.add('is-hidden');
    }

    function triggerManualUpdateCheck() {
      if (!onCheckUpdate) return;
      var st = updateState && updateState.status ? updateState.status : 'idle';
      if (manualCheckPending || st === 'checking' || st === 'updating' || st === 'restarting') return;
      updateDismissedTag = '';
      manualCheckPending = true;
      if (checkUpdateBtn) {
        checkUpdateBtn.disabled = true;
        checkUpdateBtn.textContent = '检查中...';
      }
      showFooterStatus('正在检查更新...', 'ok', 6000);
      try {
        onCheckUpdate();
      } catch (err) {
        manualCheckPending = false;
        if (checkUpdateBtn) {
          checkUpdateBtn.disabled = false;
          checkUpdateBtn.textContent = '检查更新';
        }
        showFooterStatus('检查更新失败', 'err', 2200);
      }
    }

    function setUpdateState(nextState) {
      updateState = nextState && typeof nextState === 'object' ? nextState : null;
      var st = updateState && updateState.status ? updateState.status : 'idle';
      if (manualCheckPending && st !== 'checking') {
        manualCheckPending = false;
        if (st === 'up-to-date') {
          showFooterStatus('已是最新版本', 'ok', 2200);
        } else if (st === 'available') {
          var verLabel = normalizeUpdateVer(updateState.latestVersion || updateState.tag || '');
          showFooterStatus(verLabel ? ('发现新版本 v' + verLabel) : '发现新版本', 'ok', 2400);
        } else if (st === 'error') {
          showFooterStatus(updateState && updateState.error ? ('检查失败: ' + updateState.error) : '检查更新失败', 'err', 2600);
        }
      }
      syncUpdateBanner();
    }

    function setResetIdle() {
      clearResetTimer();
      resetStage = 'idle';
      if (resetBtn) {
        resetBtn.textContent = '恢复默认';
        resetBtn.classList.remove('is-confirm');
      }
    }

    function setImportBarOpen(open) {
      importOpen = Boolean(open);
      setCollapseState(importBarWrap, importBarInner, importOpen);
      if (importBtn) {
        importBtn.classList.toggle('is-active', importOpen);
        importBtn.setAttribute('aria-expanded', importOpen ? 'true' : 'false');
      }
      if (importOpen && importInput) {
        setTimeout(function() {
          if (importOpen && importInput) {
            try { importInput.focus({ preventScroll: true }); } catch (err) { importInput.focus(); }
          }
        }, 40);
      }
    }

    function invokePatch(patch) {
      try {
        var res = onPatchConfig(patch);
        if (res && typeof res.then === 'function') {
          res.then(null, function() {
            showFooterStatus('保存失败', 'err', 2000);
          });
        }
      } catch (err) {
        showFooterStatus('保存失败', 'err', 2000);
      }
    }

    function invokeReset() {
      try {
        var res = onResetConfig();
        if (res && typeof res.then === 'function') {
          res.then(
            function() { showFooterStatus('已恢复默认', 'ok', 1600); },
            function() { showFooterStatus('重置失败', 'err', 2000); }
          );
        } else {
          showFooterStatus('已恢复默认', 'ok', 1600);
        }
      } catch (err) {
        showFooterStatus('重置失败', 'err', 2000);
      }
    }

    function getViewportSize() {
      var docEl = document.documentElement;
      var w = (typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth > 0)
        ? window.innerWidth
        : (docEl && typeof docEl.clientWidth === 'number' && docEl.clientWidth > 0 ? docEl.clientWidth : 1280);
      var h = (typeof window !== 'undefined' && typeof window.innerHeight === 'number' && window.innerHeight > 0)
        ? window.innerHeight
        : (docEl && typeof docEl.clientHeight === 'number' && docEl.clientHeight > 0 ? docEl.clientHeight : 800);
      return { width: w, height: h };
    }

    function syncPanelLayout() {
      if (!panel) return;
      var vp = getViewportSize();
      var winH = vp.height;
      panel.setAttribute('data-anchor', 'top-right');
      panel.style.top = '12px';
      panel.style.right = '12px';
      panel.style.bottom = 'auto';
      panel.style.left = 'auto';
      panel.style.maxHeight = Math.min(740, Math.max(180, winH - 28)) + 'px';
      panel.style.transformOrigin = 'top right';
    }

    function onWindowResize() {
      syncPanelLayout();
    }

    function syncThemeAttrs(cfg) {
      if (!host) return;
      var themeName = cfg.theme || 'obsidian';
      var baseLight = isLightTheme(themeName);
      var effectiveLight = baseLight;
      if (cfg.bgMode === 'wallpaper' && cfg.bgAutoPalette !== false && cfg.bgPalette) {
        var tone = cfg.bgTone || 'auto';
        effectiveLight = tone === 'light'
          ? true
          : (tone === 'dark' ? false : cfg.bgPalette.mode === 'light');
      }
      host.setAttribute('data-theme', themeName);
      if (effectiveLight) {
        host.setAttribute('data-effective-light', '1');
      } else {
        host.removeAttribute('data-effective-light');
      }
      host.setAttribute('data-accent', cfg.accent || 'cobalt');
      host.setAttribute('data-corners', cfg.corners || 'balanced');
      host.setAttribute('data-blur', cfg.surfaceBlur || 'standard');

      var customHex = normalizeHex(cfg.customAccent);
      if (customHex) {
        host.style.setProperty('--d-accent', customHex);
        host.style.setProperty('--d-accent-fg', contrastFg(customHex));
      } else {
        host.style.removeProperty('--d-accent');
        host.style.removeProperty('--d-accent-fg');
      }
    }

    function setSliderVisual(spec, val) {
      var clamped = Math.max(spec.min, Math.min(spec.max, Math.round(val)));
      var pct = ((clamped - spec.min) / (spec.max - spec.min)) * 100;
      if (String(spec.input.value) !== String(clamped)) {
        spec.input.value = String(clamped);
      }
      spec.input.style.setProperty('--pct', pct.toFixed(1) + '%');
      spec.valueEl.textContent = clamped + (spec.unit || '%');
    }

    function setActiveTab(tabId, moveFocus) {
      var valid = TABS.some(function(t) { return t.id === tabId; });
      activeTab = valid ? tabId : 'appearance';
      TABS.forEach(function(t) {
        var active = t.id === activeTab;
        var btn = tabButtons[t.id];
        var pane = tabPanels[t.id];
        if (btn) {
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-selected', active ? 'true' : 'false');
          btn.tabIndex = active ? 0 : -1;
          if (active && moveFocus) {
            try { btn.focus({ preventScroll: true }); } catch (err) { btn.focus(); }
          }
        }
        if (pane) {
          pane.classList.toggle('is-hidden', !active);
          pane.setAttribute('aria-hidden', active ? 'false' : 'true');
        }
      });
      if (panelBody) panelBody.scrollTop = 0;
    }

    function isPresetActive(preset, cfg, encodedMascot, customHex) {
      var p = preset.patch;
      var keys = Object.keys(p);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k === 'customAccent') {
          if (customHex !== p.customAccent) return false;
        } else if (k === 'mascot') {
          if (encodedMascot !== p.mascot) return false;
        } else {
          if (cfg[k] !== p[k]) return false;
        }
      }
      return true;
    }

    function isShowcaseActive(item, cfg) {
      if (!cfg || cfg.theme !== item.patch.theme) return false;
      if (item.patch.bgMode === 'shader') {
        return cfg.bgMode === 'shader' && cfg.bgShader === item.patch.bgShader;
      }
      return cfg.bgMode === item.patch.bgMode ||
        (cfg.bgMode === 'shader' && cfg.bgShader === item.patch.bgShader);
    }

    function syncAccentDisplay(cfg, customHex) {
      if (accentNameEl) {
        if (customHex) {
          accentNameEl.textContent = customHex;
          accentNameEl.classList.add('is-hex');
        } else {
          accentNameEl.textContent = findLabel(ACCENTS, cfg.accent || 'cobalt') || 'Cobalt';
          accentNameEl.classList.remove('is-hex');
        }
      }
      if (accentClearBtn) {
        accentClearBtn.classList.toggle('is-hidden', !customHex);
      }
      if (customAccentPip) {
        if (customHex) {
          customAccentPip.style.setProperty('--swatch-custom-bg', customHex);
        } else {
          customAccentPip.style.removeProperty('--swatch-custom-bg');
        }
      }
      if (customAccentInput) {
        var pickerHex = customHex || '#3B82F6';
        if (customAccentInput.value.toUpperCase() !== pickerHex) {
          customAccentInput.value = pickerHex.toLowerCase();
        }
      }
    }

    function syncControls(cfg) {
      currentConfig = cfg || {};
      syncThemeAttrs(currentConfig);

      var mascotState = parseMascot(currentConfig.mascot);
      var encodedMascot = encodeMascot(mascotState);
      var customHex = normalizeHex(currentConfig.customAccent);

      Object.keys(buttonsByKey).forEach(function(key) {
        var map = buttonsByKey[key];
        var val = key === 'mascot'
          ? encodedMascot
          : (key === 'accent' && customHex ? '__custom__' : currentConfig[key]);
        var itemKeys = Object.keys(map);
        var hasMatch = itemKeys.some(function(itemId) { return itemId === val; });
        itemKeys.forEach(function(itemId, idx) {
          var active = itemId === val;
          var btn = map[itemId];
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-checked', active ? 'true' : 'false');
          btn.tabIndex = (active || (!hasMatch && idx === 0)) ? 0 : -1;
        });
      });

      PRESETS.forEach(function(preset) {
        var btn = presetButtons[preset.id];
        if (!btn) return;
        var matched = isPresetActive(preset, currentConfig, encodedMascot, customHex);
        btn.classList.toggle('active', matched);
        btn.setAttribute('aria-pressed', matched ? 'true' : 'false');
      });

      SHOWCASE_THEMES.forEach(function(item) {
        var card = showcaseButtons[item.id];
        if (!card) return;
        var matched = isShowcaseActive(item, currentConfig);
        card.classList.toggle('active', matched);
        card.setAttribute('aria-pressed', matched ? 'true' : 'false');
      });

      syncAccentDisplay(currentConfig, customHex);

      if (auraToneNameEl) {
        auraToneNameEl.textContent = findLabel(AURA_TONES, currentConfig.auraTone || 'follow') || '跟随';
      }
      if (habitatNameEl) {
        habitatNameEl.textContent = findLabel(MASCOT_HABITATS, currentConfig.mascotHabitat || 'auto') || '自动';
      }

      if (mascotBadgeEl) {
        var isCustomMascot = encodedMascot.indexOf('r:') === 0;
        if (isCustomMascot) {
          mascotBadgeEl.textContent = '自定义 · ' + countMascotRoles(mascotState);
          mascotBadgeEl.classList.remove('is-hidden');
        } else {
          mascotBadgeEl.textContent = '';
          mascotBadgeEl.classList.add('is-hidden');
        }
      }

      Object.keys(mascotRoleButtons).forEach(function(roleId) {
        var prop = roleId === 'm' ? 'minis' : roleId;
        var active = Boolean(mascotState[prop]);
        mascotRoleButtons[roleId].classList.toggle('active', active);
        mascotRoleButtons[roleId].setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      var mascotOff = encodedMascot === 'off';
      Object.keys(mascotActionButtons).forEach(function(actId) {
        mascotActionButtons[actId].disabled = mascotOff;
      });
      if (mascotActionHintEl) {
        mascotActionHintEl.textContent = mascotOff ? '请先启用任意桌宠' : '点击触发实时动作';
      }

      Object.keys(switchesByKey).forEach(function(key) {
        var checked = isSwitchChecked(key, currentConfig);
        switchesByKey[key].setAttribute('aria-checked', checked ? 'true' : 'false');
      });

      Object.keys(slidersByKey).forEach(function(key) {
        var spec = slidersByKey[key];
        var raw = currentConfig[key];
        var val = typeof raw === 'number' && isFinite(raw) ? raw : spec.fallback;
        setSliderVisual(spec, val);
      });

      var auraOn = Boolean(currentConfig.bottomAura);
      var rippleOn = Boolean(currentConfig.chatRipple && currentConfig.chatRipple !== 'off');
      var rippleStyleVal = currentConfig.rippleStyle || 'ripple';
      var ripplePointerOn = currentConfig.ripplePointer !== false;
      var pulseOn = Boolean(currentConfig.pulseSkin);
      setCollapseState(auraSubWrap, auraSubInner, auraOn);
      setCollapseState(rippleSubWrap, rippleSubInner, rippleOn);
      setCollapseState(rippleCharsetWrap, rippleCharsetInner, rippleOn && rippleStyleVal === 'ripple');
      setCollapseState(rippleInteractiveOnlyWrap, rippleInteractiveOnlyInner, rippleOn && ripplePointerOn);
      setCollapseState(auraToneWrap, auraToneInner, auraOn || rippleOn);
      setCollapseState(pulseSubWrap, pulseSubInner, pulseOn);

      var bgModeVal = currentConfig.bgMode || 'none';
      var bgAutoPaletteOn = currentConfig.bgAutoPalette !== false;
      setCollapseState(bgWallpaperWrap, bgWallpaperInner, bgModeVal === 'wallpaper');
      setCollapseState(bgAdaptiveSubWrap, bgAdaptiveSubInner, bgModeVal === 'wallpaper' && bgAutoPaletteOn);
      setCollapseState(bgCommonWrap, bgCommonInner, bgModeVal !== 'none');
      setCollapseState(bgBlurWrap, bgBlurInner, bgModeVal === 'wallpaper');

      var wpAsset = getWallpaperAsset();
      var hasWp = Boolean(wpAsset && wpAsset.dataUrl);
      if (bgWallpaperThumbEl) {
        if (hasWp) {
          if (bgWallpaperThumbEl.getAttribute('src') !== wpAsset.dataUrl) {
            bgWallpaperThumbEl.src = wpAsset.dataUrl;
          }
          bgWallpaperThumbEl.classList.remove('is-hidden');
        } else {
          bgWallpaperThumbEl.removeAttribute('src');
          bgWallpaperThumbEl.classList.add('is-hidden');
        }
      }
      if (bgWallpaperEmptyEl) {
        bgWallpaperEmptyEl.classList.toggle('is-hidden', hasWp);
      }
      if (bgWallpaperPickBtn) {
        bgWallpaperPickBtn.textContent = hasWp ? '更换图片' : '选择图片';
      }
      if (bgWallpaperClearBtn) {
        bgWallpaperClearBtn.disabled = !hasWp;
      }

      var pal = currentConfig.bgPalette;
      if (bgPaletteRowEl) {
        if (pal && typeof pal === 'object') {
          var palKeys = ['surface', 'primary', 'secondary', 'c1', 'c3'];
          for (var pi = 0; pi < bgPaletteDotsEl.length; pi++) {
            var dotEl = bgPaletteDotsEl[pi];
            var hexVal = normalizeHex(pal[palKeys[pi]]) || '#3B82F6';
            dotEl.style.backgroundColor = hexVal;
            dotEl.title = palKeys[pi] + ': ' + hexVal;
          }
          if (bgPaletteModeEl) {
            bgPaletteModeEl.textContent = pal.mode === 'light' ? '偏浅' : '偏深';
          }
          bgPaletteRowEl.classList.remove('is-hidden');
        } else {
          bgPaletteRowEl.classList.add('is-hidden');
        }
      }
    }

    function buildGroup(title) {
      var group = el('div', 'group');
      group.appendChild(el('div', 'group-title', title));
      var card = el('div', 'group-card');
      group.appendChild(card);
      return { group: group, card: card };
    }

    function wrapCardRow(node, hasDivider) {
      var cls = hasDivider ? 'card-row has-divider' : 'card-row';
      var wrap = el('div', cls);
      wrap.appendChild(node);
      return wrap;
    }

    function buildPresetGrid() {
      var grid = el('div', 'preset-grid');
      grid.setAttribute('aria-label', '快捷预设');
      PRESETS.forEach(function(preset) {
        var btn = el('button', 'preset-btn', preset.label);
        btn.type = 'button';
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', function() {
          invokePatch(Object.assign({}, preset.patch));
          showFooterStatus('已应用「' + preset.label + '」', 'ok', 1600);
        });
        presetButtons[preset.id] = btn;
        grid.appendChild(btn);
      });
      return grid;
    }

    function buildShowcaseGrid() {
      var grid = el('div', 'showcase-grid');
      grid.setAttribute('aria-label', 'AgyTheme 示例主题');
      SHOWCASE_THEMES.forEach(function(item) {
        var card = el('button', 'showcase-card');
        card.type = 'button';
        card.setAttribute('aria-pressed', 'false');
        card.setAttribute('aria-label', item.label + ' - ' + item.subtitle);

        var strip = el('span', 'showcase-strip');
        strip.setAttribute('aria-hidden', 'true');
        strip.style.background = 'linear-gradient(90deg, ' + item.dots[0] + ' 0%, ' + item.dots[1] + ' 55%, ' + item.dots[2] + ' 100%)';

        var body = el('span', 'showcase-body');
        var head = el('span', 'showcase-head');
        head.appendChild(el('span', 'showcase-title', item.label));

        var dots = el('span', 'showcase-dots');
        dots.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < item.dots.length; i++) {
          var dot = el('span', 'showcase-dot');
          dot.style.backgroundColor = item.dots[i];
          dots.appendChild(dot);
        }
        head.appendChild(dots);

        body.appendChild(head);
        body.appendChild(el('span', 'showcase-sub', item.subtitle));

        card.appendChild(strip);
        card.appendChild(body);
        card.addEventListener('click', function() {
          invokePatch(Object.assign({}, item.patch));
          showFooterStatus('已应用「' + item.label + '」', 'ok', 1600);
        });
        showcaseButtons[item.id] = card;
        grid.appendChild(card);
      });
      return grid;
    }

    function buildThemeCards() {
      var block = el('div', 'theme-block');
      var grid = el('div', 'theme-grid');
      grid.setAttribute('aria-label', '主题');
      var entries = [];

      function selectTheme(item) {
        invokePatch({ theme: item.id });
      }

      THEMES.forEach(function(item) {
        var pal = THEME_PREVIEW[item.id] || THEME_PREVIEW.obsidian;
        var card = el('button', 'theme-card');
        card.type = 'button';
        card.setAttribute('role', 'radio');
        card.setAttribute('aria-checked', 'false');
        card.setAttribute('aria-label', '主题 ' + item.label);
        card.style.setProperty('--tp-canvas', pal.canvas);
        card.style.setProperty('--tp-sidebar', pal.sidebar);
        card.style.setProperty('--tp-surface', pal.surface);
        card.style.setProperty('--tp-bar1', pal.bar1);
        card.style.setProperty('--tp-bar2', pal.bar2);
        card.style.setProperty('--tp-primary', pal.primary);
        card.style.setProperty('--tp-border', pal.border);

        var thumb = el('span', 'theme-thumb');
        thumb.setAttribute('aria-hidden', 'true');
        var side = el('span', 'theme-thumb-side');
        side.appendChild(el('span', 'theme-thumb-dot'));
        var main = el('span', 'theme-thumb-main');
        var bars = el('span', 'theme-thumb-bars');
        bars.appendChild(el('span', 'theme-thumb-bar b1'));
        bars.appendChild(el('span', 'theme-thumb-bar b2'));
        main.appendChild(bars);
        main.appendChild(el('span', 'theme-thumb-accent'));
        thumb.appendChild(side);
        thumb.appendChild(main);

        card.appendChild(thumb);
        card.appendChild(el('span', 'theme-name', item.label));

        card.addEventListener('click', function() {
          selectTheme(item);
        });
        buttonsByKey.theme[item.id] = card;
        entries.push({ item: item, btn: card });
        grid.appendChild(card);
      });

      bindRadiogroupNav(grid, entries, selectTheme);
      block.appendChild(grid);
      return block;
    }

    function buildSegmentedControl(key, label, items, fullWidth, iconMap) {
      var seg = el('div', fullWidth ? 'seg seg-full' : 'seg');
      seg.setAttribute('aria-label', label);
      var entries = [];

      function selectItem(item) {
        var patch = {};
        patch[key] = item.id !== undefined ? item.id : item.value;
        invokePatch(patch);
      }

      items.forEach(function(item) {
        var itemId = item.id !== undefined ? item.id : item.value;
        var btn = el('button', 'seg-btn');
        btn.type = 'button';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', 'false');
        if (iconMap && iconMap[itemId]) {
          btn.innerHTML = iconMap[itemId];
          btn.appendChild(el('span', '', item.label));
        } else {
          btn.textContent = item.label;
        }
        if (item.hint) {
          btn.setAttribute('aria-label', item.hint);
        }
        btn.addEventListener('click', function() {
          selectItem(item);
        });
        buttonsByKey[key][itemId] = btn;
        entries.push({ item: item, btn: btn });
        seg.appendChild(btn);
      });

      bindRadiogroupNav(seg, entries, selectItem);
      return seg;
    }

    function buildCornerSeg() {
      var row = el('div', 'row');
      row.appendChild(el('span', 'row-title', '圆角'));
      row.appendChild(buildSegmentedControl('corners', '圆角', CORNERS, false, CORNER_ICONS));
      return row;
    }

    function buildSegmentedRow(label, key, items) {
      var row = el('div', 'row');
      row.appendChild(el('span', 'row-title', label));
      row.appendChild(buildSegmentedControl(key, label, items, false, null));
      return row;
    }

    function buildAccentRow() {
      var row = el('div', 'row');
      row.appendChild(el('span', 'row-title', '强调色'));

      var wrap = el('div', 'swatch-wrap');
      accentNameEl = el('span', 'swatch-name', 'Cobalt');

      accentClearBtn = el('button', 'swatch-clear is-hidden', '×');
      accentClearBtn.type = 'button';
      accentClearBtn.setAttribute('aria-label', '清除自定义强调色');
      accentClearBtn.title = '清除自定义强调色';
      accentClearBtn.addEventListener('click', function() {
        if (customAccentTimer) {
          clearTimeout(customAccentTimer);
          customAccentTimer = 0;
        }
        invokePatch({ customAccent: '' });
      });

      var list = el('div', 'swatches');
      list.setAttribute('aria-label', '强调色');
      var entries = [];

      function restoreAccentName() {
        var customHex = normalizeHex(currentConfig.customAccent);
        syncAccentDisplay(currentConfig, customHex);
      }

      function selectAccent(item) {
        if (item.id === '__custom__') return;
        if (customAccentTimer) {
          clearTimeout(customAccentTimer);
          customAccentTimer = 0;
        }
        invokePatch({ accent: item.id, customAccent: '' });
      }

      ACCENTS.forEach(function(item) {
        var btn = el('button', 'swatch-dot');
        btn.type = 'button';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', 'false');
        btn.setAttribute('data-accent-key', item.id);
        btn.setAttribute('aria-label', '强调色 ' + item.label);
        btn.appendChild(el('span', 'swatch-pip'));

        btn.addEventListener('mouseenter', function() {
          if (accentNameEl) {
            accentNameEl.textContent = item.label;
            accentNameEl.classList.remove('is-hex');
          }
        });
        btn.addEventListener('mouseleave', restoreAccentName);
        btn.addEventListener('focus', function() {
          if (accentNameEl) {
            accentNameEl.textContent = item.label;
            accentNameEl.classList.remove('is-hex');
          }
        });
        btn.addEventListener('blur', restoreAccentName);
        btn.addEventListener('click', function() {
          selectAccent(item);
        });
        buttonsByKey.accent[item.id] = btn;
        entries.push({ item: item, btn: btn });
        list.appendChild(btn);
      });

      var customSlot = el('span', 'swatch-custom-slot');
      customAccentBtn = el('button', 'swatch-dot swatch-custom');
      customAccentBtn.type = 'button';
      customAccentBtn.setAttribute('role', 'radio');
      customAccentBtn.setAttribute('aria-checked', 'false');
      customAccentBtn.setAttribute('aria-label', '自定义强调色');
      customAccentPip = el('span', 'swatch-pip');
      customAccentBtn.appendChild(customAccentPip);

      customAccentInput = el('input', 'color-picker-input');
      customAccentInput.type = 'color';
      customAccentInput.tabIndex = -1;
      customAccentInput.value = '#3b82f6';
      customAccentInput.setAttribute('aria-label', '选择自定义强调色');
      customAccentInput.title = '自定义 Hex 强调色';

      function showCustomHoverName() {
        if (!accentNameEl) return;
        var customHex = normalizeHex(currentConfig.customAccent);
        if (customHex) {
          accentNameEl.textContent = customHex;
          accentNameEl.classList.add('is-hex');
        } else {
          accentNameEl.textContent = '自定义';
          accentNameEl.classList.remove('is-hex');
        }
      }

      customAccentBtn.addEventListener('focus', showCustomHoverName);
      customAccentBtn.addEventListener('blur', restoreAccentName);
      customAccentBtn.addEventListener('click', function() {
        if (customAccentInput) customAccentInput.click();
      });
      customSlot.addEventListener('mouseenter', showCustomHoverName);
      customSlot.addEventListener('mouseleave', restoreAccentName);

      customAccentInput.addEventListener('input', function() {
        var hex = normalizeHex(customAccentInput.value);
        if (!hex) return;
        currentConfig.customAccent = hex;
        syncThemeAttrs(currentConfig);
        syncAccentDisplay(currentConfig, hex);
        Object.keys(buttonsByKey.accent).forEach(function(k) {
          var active = k === '__custom__';
          buttonsByKey.accent[k].classList.toggle('active', active);
          buttonsByKey.accent[k].setAttribute('aria-checked', active ? 'true' : 'false');
          buttonsByKey.accent[k].tabIndex = active ? 0 : -1;
        });
        if (onPreviewConfig) onPreviewConfig({ customAccent: hex });
        if (customAccentTimer) clearTimeout(customAccentTimer);
        customAccentTimer = setTimeout(function() {
          customAccentTimer = 0;
          invokePatch({ customAccent: hex });
        }, 180);
      });

      customAccentInput.addEventListener('change', function() {
        if (customAccentTimer) {
          clearTimeout(customAccentTimer);
          customAccentTimer = 0;
        }
        var hex = normalizeHex(customAccentInput.value);
        if (hex) invokePatch({ customAccent: hex });
      });

      customSlot.appendChild(customAccentBtn);
      customSlot.appendChild(customAccentInput);
      buttonsByKey.accent.__custom__ = customAccentBtn;
      entries.push({ item: { id: '__custom__', label: '自定义' }, btn: customAccentBtn });
      list.appendChild(customSlot);

      list.addEventListener('mouseleave', restoreAccentName);
      bindRadiogroupNav(list, entries, selectAccent);

      wrap.appendChild(accentNameEl);
      wrap.appendChild(accentClearBtn);
      wrap.appendChild(list);
      row.appendChild(wrap);
      return row;
    }

    function buildAuraToneRow() {
      var block = el('div', 'card-row has-divider tone-block');
      var header = el('div', 'tone-header');
      var titleWrap = el('div', 'tone-title-wrap');
      titleWrap.appendChild(el('span', 'row-title', '环境色调'));
      titleWrap.appendChild(el('span', 'row-desc', '同时作用于微光和背景粒子'));
      auraToneNameEl = el('span', 'tone-active-name', '跟随');
      header.appendChild(titleWrap);
      header.appendChild(auraToneNameEl);

      var dots = el('div', 'tone-dots');
      dots.setAttribute('aria-label', '环境色调');
      var entries = [];

      function restoreToneName() {
        if (auraToneNameEl) {
          auraToneNameEl.textContent = findLabel(AURA_TONES, currentConfig.auraTone || 'follow') || '跟随';
        }
      }

      function selectTone(item) {
        invokePatch({ auraTone: item.id });
      }

      AURA_TONES.forEach(function(item) {
        var btn = el('button', 'swatch-dot');
        btn.type = 'button';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', 'false');
        btn.setAttribute('aria-label', '环境色调 ' + item.label);
        btn.style.setProperty('--swatch-color', item.dot);
        btn.appendChild(el('span', 'swatch-pip'));

        btn.addEventListener('mouseenter', function() {
          if (auraToneNameEl) auraToneNameEl.textContent = item.label;
        });
        btn.addEventListener('mouseleave', restoreToneName);
        btn.addEventListener('focus', function() {
          if (auraToneNameEl) auraToneNameEl.textContent = item.label;
        });
        btn.addEventListener('blur', restoreToneName);
        btn.addEventListener('click', function() {
          selectTone(item);
        });
        buttonsByKey.auraTone[item.id] = btn;
        entries.push({ item: item, btn: btn });
        dots.appendChild(btn);
      });

      dots.addEventListener('mouseleave', restoreToneName);
      bindRadiogroupNav(dots, entries, selectTone);

      block.appendChild(header);
      block.appendChild(dots);
      return block;
    }

    function isSwitchChecked(key, cfg) {
      var raw = cfg ? cfg[key] : undefined;
      if (switchDefaults[key]) {
        return raw !== false;
      }
      return Boolean(raw);
    }

    function buildToggle(title, desc, key, defaultOn) {
      var row = el('div', 'toggle-row');
      var textWrap = el('div', 'toggle-text');
      textWrap.appendChild(el('span', 'row-title', title));
      if (desc) {
        textWrap.appendChild(el('span', 'row-desc', desc));
      }
      row.appendChild(textWrap);

      var sw = el('button', 'switch');
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', title);
      sw.setAttribute('aria-checked', defaultOn ? 'true' : 'false');

      switchDefaults[key] = Boolean(defaultOn);

      function handleToggle(e) {
        e.stopPropagation();
        var next = !isSwitchChecked(key, currentConfig);
        var patch = {};
        patch[key] = next;
        invokePatch(patch);
      }

      row.addEventListener('click', handleToggle);
      switchesByKey[key] = sw;
      row.appendChild(sw);
      return row;
    }

    function buildSlider(title, key, min, max, fallback, unit) {
      var unitSuffix = typeof unit === 'string' ? unit : '%';
      var row = el('div', 'slider-row');
      var head = el('div', 'slider-head');
      head.appendChild(el('span', 'row-title', title));
      var valueEl = el('span', 'slider-val', fallback + unitSuffix);
      head.appendChild(valueEl);

      var input = el('input', 'slider');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = '1';
      input.value = String(fallback);
      input.setAttribute('aria-label', title);

      var spec = { input: input, valueEl: valueEl, min: min, max: max, fallback: fallback, unit: unitSuffix };
      slidersByKey[key] = spec;

      function startDrag() {
        row.classList.add('is-dragging');
      }
      function endDrag() {
        row.classList.remove('is-dragging');
      }

      input.addEventListener('pointerdown', startDrag);
      input.addEventListener('pointerup', endDrag);
      input.addEventListener('pointercancel', endDrag);
      input.addEventListener('blur', endDrag);

      input.addEventListener('input', function() {
        var val = Math.round(Number(input.value));
        setSliderVisual(spec, val);
        currentConfig[key] = val;
        var patch = {};
        patch[key] = val;
        if (onPreviewConfig) onPreviewConfig(patch);
        if (sliderTimers[key]) clearTimeout(sliderTimers[key]);
        sliderTimers[key] = setTimeout(function() {
          sliderTimers[key] = 0;
          invokePatch(patch);
        }, 180);
      });

      input.addEventListener('change', function() {
        endDrag();
        if (sliderTimers[key]) {
          clearTimeout(sliderTimers[key]);
          sliderTimers[key] = 0;
        }
        var val = Math.round(Number(input.value));
        var patch = {};
        patch[key] = val;
        invokePatch(patch);
      });

      row.appendChild(head);
      row.appendChild(input);
      return row;
    }

    function buildMascotRoster() {
      var block = el('div', 'mascot-block');
      var head = el('div', 'mascot-head');
      var labelWrap = el('div', 'mascot-label-wrap');
      labelWrap.appendChild(el('span', 'row-title', '像素桌宠'));
      mascotBadgeEl = el('span', 'mascot-badge is-hidden');
      labelWrap.appendChild(mascotBadgeEl);
      head.appendChild(labelWrap);
      block.appendChild(head);

      block.appendChild(buildSegmentedControl('mascot', '像素桌宠预设', MASCOTS, true, null));

      var rolesRow = el('div', 'mascot-roles');
      rolesRow.setAttribute('aria-label', '像素桌宠角色');
      MASCOT_ROLES.forEach(function(role) {
        var btn = el('button', 'role-chip');
        btn.type = 'button';
        btn.setAttribute('data-role', role.id);
        btn.setAttribute('aria-label', role.hint || role.label);
        btn.setAttribute('aria-pressed', 'false');
        btn.appendChild(el('span', 'role-dot'));
        btn.appendChild(el('span', '', role.label));
        btn.addEventListener('click', function() {
          var st = parseMascot(currentConfig.mascot);
          var prop = role.id === 'm' ? 'minis' : role.id;
          st.gemini = false;
          st[prop] = !st[prop];
          invokePatch({ mascot: encodeMascot(st) });
        });
        mascotRoleButtons[role.id] = btn;
        rolesRow.appendChild(btn);
      });

      block.appendChild(rolesRow);
      return block;
    }

    function buildHabitatGrid() {
      var block = el('div', 'habitat-block');
      var head = el('div', 'row');
      head.appendChild(el('span', 'row-title', '角落摆件'));
      habitatNameEl = el('span', 'tone-active-name', '自动');
      head.appendChild(habitatNameEl);
      block.appendChild(head);

      var grid = el('div', 'habitat-grid');
      grid.setAttribute('aria-label', '角落摆件');
      var entries = [];

      function selectHabitat(item) {
        invokePatch({ mascotHabitat: item.id });
      }

      MASCOT_HABITATS.forEach(function(item) {
        var btn = el('button', 'habitat-chip', item.label);
        btn.type = 'button';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', 'false');
        btn.setAttribute('aria-label', '角落摆件 ' + item.label);
        btn.addEventListener('click', function() {
          selectHabitat(item);
        });
        buttonsByKey.mascotHabitat[item.id] = btn;
        entries.push({ item: item, btn: btn });
        grid.appendChild(btn);
      });

      bindRadiogroupNav(grid, entries, selectHabitat);
      block.appendChild(grid);
      return block;
    }

    function buildMascotActions() {
      var block = el('div', 'card-row has-divider action-block');
      var head = el('div', 'row');
      head.appendChild(el('span', 'row-title', '逗宠互动'));
      mascotActionHintEl = el('span', 'row-desc', '点击触发实时动作');
      head.appendChild(mascotActionHintEl);
      block.appendChild(head);

      var grid = el('div', 'action-grid');
      grid.setAttribute('aria-label', '逗宠互动');
      MASCOT_ACTIONS.forEach(function(act) {
        var btn = el('button', 'action-chip', act.label);
        btn.type = 'button';
        btn.addEventListener('click', function() {
          if (btn.disabled) return;
          if (onMascotAction) onMascotAction(act.id);
          showFooterStatus(act.feedback, 'ok', 1500);
        });
        mascotActionButtons[act.id] = btn;
        grid.appendChild(btn);
      });
      block.appendChild(grid);
      return block;
    }

    function buildCollapseBlock(contentEl) {
      var wrap = el('div', 'sub-collapse');
      var inner = el('div', 'sub-collapse-inner');
      if (Array.isArray(contentEl)) {
        contentEl.forEach(function(child) { inner.appendChild(child); });
      } else if (contentEl) {
        inner.appendChild(contentEl);
      }
      wrap.appendChild(inner);
      return { wrap: wrap, inner: inner };
    }

    function fallbackDownloadConfig(jsonText) {
      try {
        var blob = new Blob([jsonText], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'agy-guise-config.json';
        a.style.display = 'none';
        (shadow || document.body || document.documentElement).appendChild(a);
        a.click();
        if (a.parentNode) a.parentNode.removeChild(a);
        setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
        showFooterStatus('已下载配置', 'ok', 1600);
      } catch (err) {
        showFooterStatus('导出失败', 'err', 2000);
      }
    }

    function handleExportConfig() {
      var json = JSON.stringify(currentConfig, null, 2);
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          navigator.clipboard.writeText(json).then(
            function() { showFooterStatus('已复制配置', 'ok', 1600); },
            function() { fallbackDownloadConfig(json); }
          );
          return;
        } catch (err) {}
      }
      fallbackDownloadConfig(json);
    }

    function applyImportText(rawText) {
      var text = typeof rawText === 'string' ? rawText.trim() : '';
      if (!text) {
        showFooterStatus('请输入 JSON', 'err', 1800);
        return;
      }
      var parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch (err) {
        showFooterStatus('JSON 格式无效', 'err', 2000);
        return;
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        showFooterStatus('JSON 格式无效', 'err', 2000);
        return;
      }
      invokePatch(parsed);
      if (importInput) importInput.value = '';
      setImportBarOpen(false);
      showFooterStatus('已导入配置', 'ok', 1600);
    }

    function handleWallpaperFile(file) {
      if (!file) return;
      if (file.type && !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
        showFooterStatus('仅支持 PNG/JPG/WebP/GIF', 'err', 2000);
        return;
      }
      var palMod = (typeof __modules !== 'undefined' && __modules && __modules.wallpaperPalette)
        ? __modules.wallpaperPalette
        : (typeof window !== 'undefined' && window.__agyGuisePalette ? window.__agyGuisePalette : null);
      if (!palMod || typeof palMod.compressImageFile !== 'function') {
        showFooterStatus('取色模块未就绪', 'err', 2000);
        return;
      }
      showFooterStatus('正在处理壁纸...', 'ok', 4000);
      palMod.compressImageFile(file, { maxEdge: 1920, quality: 0.86 }, function(err, res) {
        if (err || !res || !res.dataUrl) {
          showFooterStatus('壁纸处理失败', 'err', 2200);
          return;
        }
        var nextPatch = { bgMode: 'wallpaper', bgPalette: res.palette || null };
        if (onSetWallpaper) {
          onSetWallpaper(res.dataUrl, res.palette || null, nextPatch);
        } else {
          invokePatch(nextPatch);
        }
        showFooterStatus('已更新壁纸', 'ok', 1600);
      });
    }

    function buildBgSection() {
      var grpBg = buildGroup('主题背景与壁纸');

      var modeBlock = el('div', 'bg-mode-block');
      var modeHead = el('div', 'row');
      modeHead.appendChild(el('span', 'row-title', '背景模式'));
      modeBlock.appendChild(modeHead);
      modeBlock.appendChild(buildSegmentedControl('bgMode', '背景模式', BG_MODES, true, null));
      grpBg.card.appendChild(wrapCardRow(modeBlock, false));

      var wpSubBox = el('div', 'aura-sub-box');
      var wpIndent = el('div', 'sub-indent');

      bgWallpaperFileInput = el('input', 'wallpaper-file-input');
      bgWallpaperFileInput.type = 'file';
      bgWallpaperFileInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
      bgWallpaperFileInput.tabIndex = -1;
      bgWallpaperFileInput.setAttribute('aria-hidden', 'true');
      bgWallpaperFileInput.addEventListener('change', function() {
        var f = bgWallpaperFileInput.files && bgWallpaperFileInput.files[0];
        bgWallpaperFileInput.value = '';
        if (f) handleWallpaperFile(f);
      });
      wpIndent.appendChild(bgWallpaperFileInput);

      bgWallpaperDropEl = el('div', 'wallpaper-drop');
      bgWallpaperDropEl.setAttribute('role', 'button');
      bgWallpaperDropEl.tabIndex = 0;
      bgWallpaperDropEl.setAttribute('aria-label', '选择或拖拽上传壁纸图片');

      bgWallpaperThumbEl = el('img', 'wallpaper-thumb is-hidden');
      bgWallpaperThumbEl.alt = '当前壁纸预览';

      bgWallpaperEmptyEl = el('div', 'wallpaper-empty');
      bgWallpaperEmptyEl.appendChild(el('span', 'wallpaper-empty-title', '点击或拖拽图片到此处'));
      bgWallpaperEmptyEl.appendChild(el('span', 'wallpaper-empty-sub', '支持 PNG、JPG、WebP、GIF'));

      bgWallpaperDropEl.appendChild(bgWallpaperThumbEl);
      bgWallpaperDropEl.appendChild(bgWallpaperEmptyEl);

      bgWallpaperDropEl.addEventListener('click', function() {
        if (bgWallpaperFileInput) bgWallpaperFileInput.click();
      });
      bgWallpaperDropEl.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (bgWallpaperFileInput) bgWallpaperFileInput.click();
        }
      });
      bgWallpaperDropEl.addEventListener('dragover', function(e) {
        e.preventDefault();
        e.stopPropagation();
        bgWallpaperDropEl.classList.add('is-dragover');
      });
      bgWallpaperDropEl.addEventListener('dragleave', function(e) {
        e.preventDefault();
        e.stopPropagation();
        bgWallpaperDropEl.classList.remove('is-dragover');
      });
      bgWallpaperDropEl.addEventListener('drop', function(e) {
        e.preventDefault();
        e.stopPropagation();
        bgWallpaperDropEl.classList.remove('is-dragover');
        var files = e.dataTransfer && e.dataTransfer.files;
        if (files && files[0]) handleWallpaperFile(files[0]);
      });
      wpIndent.appendChild(bgWallpaperDropEl);

      var wpActions = el('div', 'wallpaper-actions');
      bgWallpaperPickBtn = el('button', 'wallpaper-btn', '选择图片');
      bgWallpaperPickBtn.type = 'button';
      bgWallpaperPickBtn.addEventListener('click', function() {
        if (bgWallpaperFileInput) bgWallpaperFileInput.click();
      });
      bgWallpaperClearBtn = el('button', 'wallpaper-btn wallpaper-btn-clear', '清除');
      bgWallpaperClearBtn.type = 'button';
      bgWallpaperClearBtn.disabled = true;
      bgWallpaperClearBtn.addEventListener('click', function() {
        var clearPatch = { bgMode: 'none', bgPalette: null };
        if (onClearWallpaper) {
          onClearWallpaper(clearPatch);
        } else {
          invokePatch(clearPatch);
        }
        showFooterStatus('已清除壁纸', 'ok', 1600);
      });
      wpActions.appendChild(bgWallpaperPickBtn);
      wpActions.appendChild(bgWallpaperClearBtn);
      wpIndent.appendChild(wpActions);

      bgPaletteRowEl = el('div', 'palette-strip is-hidden');
      var dotsWrap = el('div', 'palette-dots');
      bgPaletteDotsEl = [];
      for (var d = 0; d < 5; d++) {
        var dot = el('span', 'palette-dot');
        bgPaletteDotsEl.push(dot);
        dotsWrap.appendChild(dot);
      }
      bgPaletteModeEl = el('span', 'palette-mode-badge', '偏深');
      bgPaletteRowEl.appendChild(dotsWrap);
      bgPaletteRowEl.appendChild(bgPaletteModeEl);
      wpIndent.appendChild(bgPaletteRowEl);

      wpIndent.appendChild(buildToggle('自动适配图片配色', '根据壁纸取色自动生成和谐表面与高亮', 'bgAutoPalette', true));

      var adaptiveSubBox = el('div', 'bg-mode-block');
      var toneHead = el('div', 'row');
      toneHead.appendChild(el('span', 'row-title', '明暗基调'));
      adaptiveSubBox.appendChild(toneHead);
      adaptiveSubBox.appendChild(buildSegmentedControl('bgTone', '明暗基调', BG_TONES, true, null));
      adaptiveSubBox.appendChild(buildSlider('配色融合强度', 'bgTintStrength', 0, 100, 75, '%'));
      var adaptiveBlock = buildCollapseBlock(adaptiveSubBox);
      bgAdaptiveSubWrap = adaptiveBlock.wrap;
      bgAdaptiveSubInner = adaptiveBlock.inner;
      wpIndent.appendChild(bgAdaptiveSubWrap);

      wpSubBox.appendChild(wpIndent);
      var wpBlock = buildCollapseBlock(wpSubBox);
      bgWallpaperWrap = wpBlock.wrap;
      bgWallpaperInner = wpBlock.inner;
      grpBg.card.appendChild(bgWallpaperWrap);

      var commonSubBox = el('div', 'aura-sub-box');
      var commonIndent = el('div', 'sub-indent');
      commonIndent.appendChild(buildSlider('背景透出度', 'bgOpacity', 10, 95, 55, '%'));
      var bgBlurBlock = buildCollapseBlock(buildSlider('背景模糊', 'bgBlur', 0, 24, 4, 'px'));
      bgBlurWrap = bgBlurBlock.wrap;
      bgBlurWrap.classList.add('sub-collapse-row');
      bgBlurInner = bgBlurBlock.inner;
      commonIndent.appendChild(bgBlurWrap);
      commonSubBox.appendChild(commonIndent);
      var commonBlock = buildCollapseBlock(commonSubBox);
      bgCommonWrap = commonBlock.wrap;
      bgCommonInner = commonBlock.inner;
      grpBg.card.appendChild(bgCommonWrap);

      return grpBg.group;
    }

    function buildAppearanceTab() {
      var pane = el('div', 'tab-panel');
      pane.id = 'agy-panel-appearance';
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', 'agy-tab-appearance');

      var grpPreset = buildGroup('快捷预设');
      grpPreset.card.appendChild(buildPresetGrid());
      pane.appendChild(grpPreset.group);

      var grpShowcase = buildGroup('AgyTheme 示例主题');
      grpShowcase.card.appendChild(buildShowcaseGrid());
      pane.appendChild(grpShowcase.group);

      var grpColor = buildGroup('主题与色彩');
      grpColor.card.appendChild(buildThemeCards());
      grpColor.card.appendChild(wrapCardRow(buildCornerSeg(), true));
      grpColor.card.appendChild(wrapCardRow(buildAccentRow(), true));
      grpColor.card.appendChild(wrapCardRow(buildSegmentedRow('气泡', 'bubbleStyle', BUBBLE_STYLES), true));
      pane.appendChild(grpColor.group);

      pane.appendChild(buildBgSection());

      var grpRead = buildGroup('阅读与材质');
      grpRead.card.appendChild(wrapCardRow(buildSegmentedRow('字体', 'fontFamily', FONT_FAMILIES), false));
      grpRead.card.appendChild(wrapCardRow(buildSlider('字号', 'chatFontScale', 90, 120, 100), true));
      grpRead.card.appendChild(wrapCardRow(buildSegmentedRow('阅读宽度', 'readingWidth', READING_WIDTHS), true));
      grpRead.card.appendChild(wrapCardRow(buildSegmentedRow('磨砂模糊', 'surfaceBlur', SURFACE_BLURS), true));
      pane.appendChild(grpRead.group);

      return pane;
    }

    function buildAtmosphereTab() {
      var pane = el('div', 'tab-panel');
      pane.id = 'agy-panel-atmosphere';
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', 'agy-tab-atmosphere');

      var grpAura = buildGroup('微光与波纹');
      grpAura.card.appendChild(wrapCardRow(buildToggle('底部微光', '输入框下方的呼吸光晕', 'bottomAura'), false));

      var auraSubBox = el('div', 'aura-sub-box');
      var auraIndent = el('div', 'sub-indent');
      auraIndent.appendChild(buildSlider('亮度', 'auraBrightness', 0, 100, 65));
      auraIndent.appendChild(buildSlider('高度', 'auraHeight', 16, 48, 32));
      auraIndent.appendChild(buildSegmentedRow('范围', 'auraScope', AURA_SCOPES));
      auraIndent.appendChild(buildSegmentedRow('流速', 'auraSpeed', AURA_SPEEDS));
      auraSubBox.appendChild(auraIndent);
      var auraBlock = buildCollapseBlock(auraSubBox);
      auraSubWrap = auraBlock.wrap;
      auraSubInner = auraBlock.inner;
      grpAura.card.appendChild(auraSubWrap);

      grpAura.card.appendChild(wrapCardRow(buildSegmentedRow('背景粒子', 'chatRipple', CHAT_RIPPLES), true));

      var rippleSubBox = el('div', 'aura-sub-box');
      var rippleIndent = el('div', 'sub-indent');
      rippleIndent.appendChild(buildSegmentedRow('风格', 'rippleStyle', RIPPLE_STYLES));
      var rippleCharsetBlock = buildCollapseBlock(buildSegmentedRow('字符集', 'rippleCharset', RIPPLE_CHARSETS));
      rippleCharsetWrap = rippleCharsetBlock.wrap;
      rippleCharsetWrap.classList.add('sub-collapse-row');
      rippleCharsetInner = rippleCharsetBlock.inner;
      rippleIndent.appendChild(rippleCharsetWrap);
      rippleIndent.appendChild(buildSegmentedRow('范围', 'rippleScope', RIPPLE_SCOPES));
      rippleIndent.appendChild(buildSegmentedRow('密度', 'rippleDensity', RIPPLE_DENSITIES));
      rippleIndent.appendChild(buildSegmentedRow('流速', 'rippleSpeed', RIPPLE_SPEEDS));
      rippleIndent.appendChild(buildToggle('鼠标互动动效', '鼠标划过或点击时触发波纹与粒子推散', 'ripplePointer', true));
      var rippleInteractiveOnlyBlock = buildCollapseBlock(buildToggle('仅交互点亮', '平时静默，光标经过时点亮', 'rippleInteractiveOnly'));
      rippleInteractiveOnlyWrap = rippleInteractiveOnlyBlock.wrap;
      rippleInteractiveOnlyWrap.classList.add('sub-collapse-row');
      rippleInteractiveOnlyInner = rippleInteractiveOnlyBlock.inner;
      rippleIndent.appendChild(rippleInteractiveOnlyWrap);
      rippleSubBox.appendChild(rippleIndent);
      var rippleBlock = buildCollapseBlock(rippleSubBox);
      rippleSubWrap = rippleBlock.wrap;
      rippleSubInner = rippleBlock.inner;
      grpAura.card.appendChild(rippleSubWrap);

      var toneBlock = buildCollapseBlock(buildAuraToneRow());
      auraToneWrap = toneBlock.wrap;
      auraToneInner = toneBlock.inner;
      grpAura.card.appendChild(auraToneWrap);
      pane.appendChild(grpAura.group);

      var grpFx = buildGroup('动效与状态栏');
      grpFx.card.appendChild(wrapCardRow(buildToggle('棱镜追光边框', '鼠标靠近卡片时边缘发光', 'prismRim'), false));
      grpFx.card.appendChild(wrapCardRow(buildToggle('流式文字羽化', '回复逐字淡入', 'streamFeather'), true));
      grpFx.card.appendChild(wrapCardRow(buildSegmentedRow('减弱动效', 'reducedMotion', REDUCED_MOTIONS), true));
      grpFx.card.appendChild(wrapCardRow(buildToggle('Pulse 状态条换肤', '让 antigravity-pulse 状态条跟随当前主题', 'pulseSkin'), true));

      var pulseSubBox = el('div', 'aura-sub-box');
      var pulseIndent = el('div', 'sub-indent');
      pulseIndent.appendChild(buildToggle('紧凑模式', '', 'pulseCompact'));
      pulseSubBox.appendChild(pulseIndent);
      var pulseBlock = buildCollapseBlock(pulseSubBox);
      pulseSubWrap = pulseBlock.wrap;
      pulseSubInner = pulseBlock.inner;
      grpFx.card.appendChild(pulseSubWrap);
      pane.appendChild(grpFx.group);

      return pane;
    }

    function buildMascotTab() {
      var pane = el('div', 'tab-panel');
      pane.id = 'agy-panel-mascot';
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', 'agy-tab-mascot');

      var grpRoster = buildGroup('角色编队');
      grpRoster.card.appendChild(buildMascotRoster());
      pane.appendChild(grpRoster.group);

      var grpHabitat = buildGroup('栖息地与互动');
      grpHabitat.card.appendChild(buildHabitatGrid());
      grpHabitat.card.appendChild(buildMascotActions());
      pane.appendChild(grpHabitat.group);

      return pane;
    }

    function buildDom() {
      var existing = document.getElementById(HOST_ID);
      if (existing) existing.remove();

      host = document.createElement('div');
      host.id = HOST_ID;
      host.setAttribute('data-agy-guise-own', '1');
      shadow = host.attachShadow({ mode: 'open' });

      var style = document.createElement('style');
      style.textContent = STYLES;
      shadow.appendChild(style);

      panel = el('section', 'panel');
      panel.tabIndex = -1;
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'AGY Guise 外观设置');

      var header = el('div', 'header');
      var brand = el('div', 'brand');
      var brandIcon = el('span', 'brand-icon');
      brandIcon.setAttribute('aria-hidden', 'true');
      brandIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><polygon points="12 2.5 20 11.5 12 21.5 4 11.5" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="4" y1="11.5" x2="20" y2="11.5" stroke="currentColor" stroke-width="1.4"/></svg>';
      brand.appendChild(brandIcon);
      brand.appendChild(el('span', 'title', 'AGY Guise'));
      verBtn = el('button', 'ver', 'v' + version);
      verBtn.type = 'button';
      verBtn.title = '点击检查更新';
      verBtn.setAttribute('aria-label', '检查更新（当前 v' + version + '）');
      verBtn.addEventListener('click', triggerManualUpdateCheck);
      brand.appendChild(verBtn);
      var closeBtn = el('button', 'close-btn', '×');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', '关闭设置');
      closeBtn.addEventListener('click', function() { api.close(); });
      header.appendChild(brand);
      header.appendChild(closeBtn);
      panel.appendChild(header);

      updateBannerEl = el('div', 'update-banner is-hidden');
      var updateBannerIcon = el('span', 'update-banner-icon');
      updateBannerIcon.setAttribute('aria-hidden', 'true');
      updateBannerIcon.innerHTML = '<svg viewBox="0 0 16 16" fill="none"><path d="M8 2.5v7m0 0-2.75-2.75M8 9.5l2.75-2.75M3 12.5h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      updateBannerTextEl = el('span', 'update-banner-text', '');
      var updateBannerActions = el('div', 'update-banner-actions');
      updateApplyBtn = el('button', 'update-btn', '一键更新');
      updateApplyBtn.type = 'button';
      updateApplyBtn.addEventListener('click', function() {
        if (!onApplyUpdate) return;
        updateDismissedTag = '';
        updateApplyBtn.disabled = true;
        updateApplyBtn.textContent = '更新中...';
        if (updateBannerEl) {
          updateBannerEl.classList.remove('is-err');
          updateBannerEl.classList.add('is-busy');
        }
        if (updateDismissBtn) updateDismissBtn.classList.add('is-hidden');
        try {
          onApplyUpdate();
        } catch (err) {
          showFooterStatus('启动更新失败', 'err', 2200);
          syncUpdateBanner();
        }
      });
      updateDismissBtn = el('button', 'update-dismiss', '×');
      updateDismissBtn.type = 'button';
      updateDismissBtn.title = '忽略本次提醒';
      updateDismissBtn.setAttribute('aria-label', '忽略本次更新提醒');
      updateDismissBtn.addEventListener('click', function() {
        updateDismissedTag = (updateState && (updateState.tag || updateState.latestVersion)) || '__dismissed__';
        syncUpdateBanner();
      });
      updateBannerActions.appendChild(updateApplyBtn);
      updateBannerActions.appendChild(updateDismissBtn);
      updateBannerEl.appendChild(updateBannerIcon);
      updateBannerEl.appendChild(updateBannerTextEl);
      updateBannerEl.appendChild(updateBannerActions);
      panel.appendChild(updateBannerEl);

      // 3-tab navigation bar
      var tabBar = el('div', 'tab-bar');
      var tabList = el('div', 'tab-list');
      tabList.setAttribute('role', 'tablist');
      tabList.setAttribute('aria-label', '设置分页');
      TABS.forEach(function(tab) {
        var btn = el('button', 'tab-btn', tab.label);
        btn.type = 'button';
        btn.id = 'agy-tab-' + tab.id;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-controls', 'agy-panel-' + tab.id);
        btn.setAttribute('aria-selected', 'false');
        btn.tabIndex = -1;
        btn.addEventListener('click', function() {
          setActiveTab(tab.id, false);
        });
        tabButtons[tab.id] = btn;
        tabList.appendChild(btn);
      });
      tabList.addEventListener('keydown', function(e) {
        var k = e.key;
        var idx = -1;
        for (var i = 0; i < TABS.length; i++) {
          if (tabButtons[TABS[i].id] === e.target) {
            idx = i;
            break;
          }
        }
        if (idx === -1) return;
        var nextIdx = -1;
        if (k === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
        else if (k === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
        else if (k === 'Home') nextIdx = 0;
        else if (k === 'End') nextIdx = TABS.length - 1;
        if (nextIdx === -1) return;
        e.preventDefault();
        e.stopPropagation();
        setActiveTab(TABS[nextIdx].id, true);
      });
      tabBar.appendChild(tabList);
      panel.appendChild(tabBar);

      panelBody = el('div', 'panel-body');
      tabPanels.appearance = buildAppearanceTab();
      tabPanels.atmosphere = buildAtmosphereTab();
      tabPanels.mascot = buildMascotTab();
      panelBody.appendChild(tabPanels.appearance);
      panelBody.appendChild(tabPanels.atmosphere);
      panelBody.appendChild(tabPanels.mascot);
      panel.appendChild(panelBody);

      // Collapsible inline import strip above footer
      var importBox = el('div', 'import-bar-box');
      importInput = el('input', 'import-input');
      importInput.type = 'text';
      importInput.placeholder = '粘贴 JSON 配置...';
      importInput.setAttribute('aria-label', '粘贴 JSON 配置');
      importInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyImportText(importInput.value);
        }
      });

      importFileInput = el('input', 'import-file-input');
      importFileInput.type = 'file';
      importFileInput.accept = '.json,application/json';
      importFileInput.tabIndex = -1;
      importFileInput.setAttribute('aria-hidden', 'true');
      importFileInput.addEventListener('change', function() {
        var file = importFileInput.files && importFileInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function() {
          applyImportText(String(reader.result || ''));
        };
        reader.onerror = function() {
          showFooterStatus('读取文件失败', 'err', 2000);
        };
        reader.readAsText(file);
        importFileInput.value = '';
      });

      var fileBtn = el('button', 'import-mini-btn', '文件');
      fileBtn.type = 'button';
      fileBtn.addEventListener('click', function() {
        if (importFileInput) importFileInput.click();
      });

      var applyBtn = el('button', 'import-mini-btn import-apply-btn', '应用');
      applyBtn.type = 'button';
      applyBtn.addEventListener('click', function() {
        applyImportText(importInput ? importInput.value : '');
      });

      importBox.appendChild(importInput);
      importBox.appendChild(fileBtn);
      importBox.appendChild(applyBtn);
      importBox.appendChild(importFileInput);

      var importBlock = buildCollapseBlock(importBox);
      importBarWrap = importBlock.wrap;
      importBarWrap.classList.add('import-bar');
      importBarInner = importBlock.inner;
      setCollapseState(importBarWrap, importBarInner, false);
      panel.appendChild(importBarWrap);

      var footer = el('div', 'footer');
      var footerActions = el('div', 'footer-actions');

      resetBtn = el('button', 'footer-btn reset-btn', '恢复默认');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', function() {
        if (resetStage === 'idle') {
          resetStage = 'confirm';
          resetBtn.textContent = '确认重置？';
          resetBtn.classList.add('is-confirm');
          clearResetTimer();
          resetTimer = setTimeout(setResetIdle, 3000);
          return;
        }
        setResetIdle();
        clearSliderTimers();
        invokeReset();
      });

      exportBtn = el('button', 'footer-btn', '导出');
      exportBtn.type = 'button';
      exportBtn.addEventListener('click', handleExportConfig);

      importBtn = el('button', 'footer-btn', '导入');
      importBtn.type = 'button';
      importBtn.setAttribute('aria-expanded', 'false');
      importBtn.addEventListener('click', function() {
        setImportBarOpen(!importOpen);
      });

      checkUpdateBtn = el('button', 'footer-btn', '检查更新');
      checkUpdateBtn.type = 'button';
      checkUpdateBtn.title = '检查新版本';
      checkUpdateBtn.addEventListener('click', triggerManualUpdateCheck);

      footerActions.appendChild(resetBtn);
      footerActions.appendChild(exportBtn);
      footerActions.appendChild(importBtn);
      footerActions.appendChild(checkUpdateBtn);

      metaHintEl = el('span', 'meta-hint', DEFAULT_HINT);
      footer.appendChild(footerActions);
      footer.appendChild(metaHintEl);
      panel.appendChild(footer);

      shadow.appendChild(panel);
      (document.documentElement || document.body).appendChild(host);
      setActiveTab(activeTab, false);
      syncPanelLayout();
      syncUpdateBanner();
    }

    function onKeyDown(e) {
      var isGKey = e.code === 'KeyG' || (e.key && e.key.toLowerCase() === 'g');
      var isAltShiftG = e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && isGKey;
      var isCtrlAltG = e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey && isGKey;
      if (isAltShiftG || isCtrlAltG) {
        e.preventDefault();
        api.toggle();
        return;
      }
      if (isOpen && e.key === 'Escape') {
        e.preventDefault();
        if (importOpen) {
          setImportBarOpen(false);
          return;
        }
        api.close();
      }
    }

    function onDocPointerDown(e) {
      if (!isOpen || !host) return;
      var path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      if (path.indexOf(host) !== -1 || host.contains(e.target)) return;
      api.close();
    }

    var api = {
      mount: function() {
        if (mounted) return;
        mounted = true;
        buildDom();
        var initCfg = getConfig();
        syncControls(initCfg);
        syncPanelLayout();
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('resize', onWindowResize, { passive: true });
        document.addEventListener('pointerdown', onDocPointerDown, true);
      },
      update: function(config) {
        if (!mounted) return;
        var nextCfg = config || getConfig();
        syncControls(nextCfg);
      },
      setUpdateState: function(nextState) {
        setUpdateState(nextState);
      },
      open: function() {
        if (!mounted || isOpen) return;
        isOpen = true;
        syncPanelLayout();
        setActiveTab(activeTab, false);
        if (panel) {
          panel.classList.add('open');
          try {
            panel.focus({ preventScroll: true });
          } catch (err) {
            panel.focus();
          }
        }
      },
      close: function() {
        if (!mounted || !isOpen) return;
        isOpen = false;
        setResetIdle();
        setImportBarOpen(false);
        renderFooterHint();
        if (panel) panel.classList.remove('open');
      },
      toggle: function() {
        if (isOpen) api.close();
        else api.open();
      },
      destroy: function() {
        if (!mounted) return;
        mounted = false;
        isOpen = false;
        importOpen = false;
        activeTab = 'appearance';
        clearSliderTimers();
        clearResetTimer();
        clearFooterStatusTimer();
        window.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('resize', onWindowResize);
        document.removeEventListener('pointerdown', onDocPointerDown, true);
        if (host && host.parentNode) host.parentNode.removeChild(host);
        host = shadow = panel = panelBody = null;
        tabButtons = {};
        tabPanels = {};
        auraSubWrap = auraSubInner = rippleSubWrap = rippleSubInner = null;
        rippleCharsetWrap = rippleCharsetInner = null;
        rippleInteractiveOnlyWrap = rippleInteractiveOnlyInner = null;
        auraToneWrap = auraToneInner = pulseSubWrap = pulseSubInner = null;
        bgWallpaperWrap = bgWallpaperInner = null;
        bgCommonWrap = bgCommonInner = bgBlurWrap = bgBlurInner = bgAdaptiveSubWrap = bgAdaptiveSubInner = null;
        bgWallpaperFileInput = bgWallpaperDropEl = bgWallpaperThumbEl = bgWallpaperEmptyEl = null;
        bgWallpaperPickBtn = bgWallpaperClearBtn = bgPaletteRowEl = bgPaletteModeEl = null;
        bgPaletteDotsEl = [];
        accentNameEl = accentClearBtn = customAccentBtn = customAccentPip = customAccentInput = null;
        auraToneNameEl = mascotBadgeEl = habitatNameEl = mascotActionHintEl = null;
        importBarWrap = importBarInner = importInput = importFileInput = importBtn = checkUpdateBtn = exportBtn = null;
        resetBtn = metaHintEl = null;
        verBtn = updateBannerEl = updateBannerTextEl = updateApplyBtn = updateDismissBtn = null;
        manualCheckPending = false;
        buttonsByKey = createButtonBuckets();
        presetButtons = {};
        showcaseButtons = {};
        mascotRoleButtons = {};
        mascotActionButtons = {};
        switchesByKey = {};
        switchDefaults = {};
        slidersByKey = {};
        footerStatusActive = false;
        resetStage = 'idle';
      }
    };

    return api;
  };
})(typeof __modules !== 'undefined' ? __modules : {});
