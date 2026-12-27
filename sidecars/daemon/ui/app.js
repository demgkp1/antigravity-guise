'use strict';

(() => {
  const DEFAULT_HINT = '配置自动保存';
  const AD_ASTRA_STUDIO_URL = '/ad-astra-studio/studio.html?transport=sidecar';

  const TABS = [
    { id: 'appearance', label: '外观' },
    { id: 'atmosphere', label: '光影' },
    { id: 'mascot', label: '桌宠' },
  ];

  const ENGINE_MODES = [
    {
      id: 'guise',
      label: 'AGY Guise',
      desc: '原生皮肤 + 桌宠 + 壁纸',
    },
    {
      id: 'ad-astra',
      label: 'AGY Guise · LONE TRAIL',
      desc: '完整 6 相位 HUD 引擎',
    },
  ];

  const PRESETS = [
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
        reducedMotion: 'system',
      },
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
        reducedMotion: 'system',
      },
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
        reducedMotion: 'system',
      },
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
        mascot: 'off',
      },
    },
  ];

  const SHOWCASE_THEMES = [
    {
      id: 'starvault',
      label: '碎镜星穹',
      subtitle: '星穹紫蓝 · Gemini 娘',
      dots: ['#090A14', '#A78BFA', '#38BDF8'],
      patch: { theme: 'starvault', accent: 'cobalt', customAccent: '', bubbleStyle: 'prism', mascot: 'gemini', bgMode: 'none', bgShader: 'starvault' },
    },
  ];

  function isLightTheme(themeName) {
    return (
      themeName === 'light' ||
      themeName === 'paper' ||
      themeName === 'washi-light' ||
      themeName === 'eclipse-light' ||
      themeName === 'astra-light'
    );
  }

  const THEMES = [
    { id: 'obsidian', label: '黑曜石', hint: 'Obsidian' },
    { id: 'warm', label: '暖灰', hint: 'Warm' },
    { id: 'light', label: '极简白', hint: 'Light' },
    { id: 'midnight', label: '午夜蓝', hint: 'Midnight' },
    { id: 'forest', label: '苍松墨', hint: 'Forest' },
    { id: 'paper', label: '柔纸白', hint: 'Paper' },
    { id: 'starvault', label: '碎镜星穹', hint: 'Starvault' },
  ];

  const BG_MODES = [
    { id: 'none', label: '纯色' },
    { id: 'wallpaper', label: '自定义壁纸' },
  ];

  const BG_TONES = [
    { id: 'auto', label: '跟随图片' },
    { id: 'dark', label: '深色' },
    { id: 'light', label: '浅色' },
  ];

  const ACCENTS = [
    { id: 'cobalt', label: '钴蓝' },
    { id: 'iris', label: '鸢尾' },
    { id: 'amber', label: '琥珀' },
    { id: 'mono', label: '素灰' },
  ];

  const CORNERS = [
    { id: 'sharp', label: '锐利' },
    { id: 'balanced', label: '均衡' },
    { id: 'soft', label: '柔润' },
  ];

  const FONT_FAMILIES = [
    { id: 'default', label: '原生', hint: '原生（保留 AGY 原生字体）' },
    { id: 'system', label: '系统' },
    { id: 'serif', label: '衬线' },
    { id: 'mono', label: '等宽' },
  ];

  const READING_WIDTHS = [
    { id: 'full', label: '全宽' },
    { id: 'comfortable', label: '舒适' },
    { id: 'focused', label: '专注' },
  ];

  const BUBBLE_STYLES = [
    { id: 'glass', label: '玻璃' },
    { id: 'prism', label: '棱镜' },
    { id: 'aura', label: '光晕' },
  ];

  const SURFACE_BLURS = [
    { id: 'off', label: '关', hint: '关闭' },
    { id: 'light', label: '轻' },
    { id: 'standard', label: '标准' },
    { id: 'rich', label: '浓' },
  ];

  const AURA_TONES = [
    { id: 'follow', label: '跟随' },
    { id: 'prism', label: '棱镜' },
    { id: 'warm', label: '暖金' },
    { id: 'cobalt', label: '钴蓝' },
    { id: 'iris', label: '紫罗兰' },
    { id: 'amber', label: '琥珀' },
    { id: 'neon', label: '霓虹' },
    { id: 'mono', label: '单色' },
  ];

  const AURA_SCOPES = [
    { id: 'all', label: '全页' },
    { id: 'home', label: '首页' },
    { id: 'chat', label: '对话' },
  ];

  const AURA_SPEEDS = [
    { id: 'calm', label: '柔和' },
    { id: 'normal', label: '标准' },
    { id: 'lively', label: '灵动' },
  ];

  const CHAT_RIPPLES = [
    { id: 'off', label: '关', hint: '关闭' },
    { id: 'subtle', label: '微弱' },
    { id: 'medium', label: '适中' },
    { id: 'full', label: '充沛' },
  ];

  const RIPPLE_STYLES = [
    { id: 'ripple', label: '波纹' },
    { id: 'stardust', label: '星尘' },
    { id: 'rain', label: '雨丝' },
    { id: 'constellation', label: '星座' },
  ];

  const RIPPLE_CHARSETS = [
    { id: 'alnum', label: '字母' },
    { id: 'kana', label: '假名' },
    { id: 'matrix', label: '矩阵' },
    { id: 'dots', label: '星点' },
  ];

  const RIPPLE_SCOPES = [
    { id: 'all', label: '全页' },
    { id: 'home', label: '首页' },
    { id: 'chat', label: '对话' },
  ];

  const RIPPLE_DENSITIES = [
    { id: 'sparse', label: '稀疏' },
    { id: 'normal', label: '标准' },
    { id: 'dense', label: '致密' },
  ];

  const RIPPLE_SPEEDS = [
    { id: 'calm', label: '柔和' },
    { id: 'normal', label: '标准' },
    { id: 'lively', label: '灵动' },
  ];

  const REDUCED_MOTIONS = [
    { id: 'system', label: '跟随系统' },
    { id: 'on', label: '开' },
    { id: 'off', label: '关' },
  ];

  const MASCOTS = [
    { id: 'off', label: '关闭' },
    { id: 'crab', label: '螃蟹' },
    { id: 'minis', label: '迷你' },
    { id: 'quad', label: '四宠' },
    { id: 'quad-minis', label: '四宠+迷你' },
    { id: 'gemini', label: 'Gemini 娘', hint: 'Gemini 娘（Q 版矢量）' },
  ];

  const MASCOT_ROLES = [
    { id: 'c', label: '火蟹', hint: '火蟹槽位 (c)' },
    { id: 'k', label: '暗影猫', hint: '暗影猫槽位 (k)' },
    { id: 'd', label: '白龙', hint: '白龙槽位 (d)' },
    { id: 'w', label: '蓝鲸', hint: '蓝鲸槽位 (w)' },
    { id: 'm', label: '迷你×3', hint: '迷你伙伴开关 (+m)' },
  ];

  const MASCOT_HABITATS = [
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
    { id: 'vinyl', label: '黑胶' },
  ];

  const MASCOT_ACTIONS = [
    { id: 'feedDonut', label: '喂甜甜圈', feedback: '已投喂甜甜圈' },
    { id: 'feedCoffee', label: '端咖啡', feedback: '已递上咖啡' },
    { id: 'stack', label: '叠罗汉', feedback: '已触发叠罗汉' },
    { id: 'cheer', label: '欢呼', feedback: '已触发欢呼' },
    { id: 'theater', label: '小剧场', feedback: '已开启小剧场' },
  ];

  const MASCOT_SPECIES = ['c', 'k', 'd', 'w'];
  const MASCOT_PRESETS = {
    off: { c: false, k: false, d: false, w: false, minis: false, gemini: false },
    crab: { c: true, k: true, d: false, w: false, minis: false, gemini: false },
    dual: { c: true, k: true, d: false, w: false, minis: false, gemini: false },
    minis: { c: true, k: true, d: false, w: false, minis: true, gemini: false },
    quad: { c: true, k: true, d: true, w: true, minis: false, gemini: false },
    'quad-minis': { c: true, k: true, d: true, w: true, minis: true, gemini: false },
    gemini: { c: false, k: false, d: false, w: false, minis: false, gemini: true },
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createCornerSvg(cornerId) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'corner-ico');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    const dMap = {
      sharp: 'M2 10V4.8A2.8 2.8 0 0 1 4.8 2H10',
      balanced: 'M2 10V6.8A4.8 4.8 0 0 1 6.8 2H10',
      soft: 'M2 10V8.4A6.4 6.4 0 0 1 8.4 2H10',
    };
    path.setAttribute('d', dMap[cornerId] || dMap.balanced);
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linecap', 'round');
    svg.appendChild(path);
    return svg;
  }

  function normalizeHex(v) {
    if (typeof v !== 'string') return '';
    const s = v.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
    if (/^[0-9a-fA-F]{6}$/.test(s)) return `#${s.toUpperCase()}`;
    const shortMatch = /^#?([0-9a-fA-F]{3})$/.exec(s);
    if (shortMatch) {
      const h = shortMatch[1].toUpperCase();
      return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
    }
    return '';
  }

  function contrastFg(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const lin = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const contrastDark = (lum + 0.05) / 0.0534;
    const contrastLight = 1.05 / (lum + 0.05);
    return contrastDark >= contrastLight ? '#0B0B0E' : '#FFFFFF';
  }

  function parseMascot(val) {
    if (val === false) return { ...MASCOT_PRESETS.off };
    const s = typeof val === 'string' ? val.trim().toLowerCase() : '';
    if (!s) return { ...MASCOT_PRESETS['quad-minis'] };
    if (s === 'false' || s === 'none') return { ...MASCOT_PRESETS.off };
    if (MASCOT_PRESETS[s]) return { ...MASCOT_PRESETS[s] };
    const m = /^r:(?:([ckdw][0-4](?:,[ckdw][0-4])*)?(\+m)?)$/.exec(s);
    if (!m) return { ...MASCOT_PRESETS['quad-minis'] };
    const st = { c: false, k: false, d: false, w: false, minis: Boolean(m[2]), gemini: false };
    if (m[1]) {
      const parts = m[1].split(',');
      const seen = {};
      let rawTotal = 0;
      for (let i = 0; i < parts.length; i += 1) {
        const sp = parts[i].charAt(0);
        const n = Number(parts[i].slice(1));
        if (!MASCOT_SPECIES.includes(sp) || seen[sp] || !Number.isInteger(n) || n < 0 || n > 4) {
          return { ...MASCOT_PRESETS['quad-minis'] };
        }
        seen[sp] = true;
        rawTotal += n;
        st[sp] = n > 0;
      }
      if (rawTotal > 6) return { ...MASCOT_PRESETS['quad-minis'] };
    }
    return st;
  }

  function encodeMascot(st) {
    const s = st || {};
    const c = Boolean(s.c);
    const k = Boolean(s.k);
    const d = Boolean(s.d);
    const w = Boolean(s.w);
    const minis = Boolean(s.minis);
    if (s.gemini && !c && !k && !d && !w && !minis) return 'gemini';
    if (!c && !k && !d && !w && !minis) return 'off';
    if (c && k && !d && !w) return minis ? 'minis' : 'crab';
    if (c && k && d && w) return minis ? 'quad-minis' : 'quad';
    const slots = MASCOT_SPECIES.filter((sp) => s[sp]).map((sp) => `${sp}1`);
    return `r:${slots.join(',')}${minis ? '+m' : ''}`;
  }

  function findLabel(items, id) {
    const found = items.find((item) => item.id === id);
    return found ? found.label : '';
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
    groupEl.addEventListener('keydown', (e) => {
      const k = e.key;
      const idx = entries.findIndex((entry) => entry.btn === e.target || entry.btn.contains(e.target));
      if (idx === -1) return;
      let nextIdx = -1;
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
      const target = entries[nextIdx];
      entries.forEach((entry, j) => {
        const active = j === nextIdx;
        entry.btn.tabIndex = active ? 0 : -1;
        entry.btn.setAttribute('aria-checked', active ? 'true' : 'false');
        entry.btn.classList.toggle('active', active);
      });
      try {
        target.btn.focus({ preventScroll: true });
      } catch {
        target.btn.focus();
      }
      onSelect(target.item);
    });
  }

  const sidecarToken = new URLSearchParams(window.location.search).get('token') || '';

  function sidecarFetch(path, options) {
    if (window.sidecar && typeof window.sidecar.fetch === 'function') {
      return window.sidecar.fetch(path, options);
    }
    const opts = options && typeof options === 'object' ? { ...options } : {};
    const headers = new Headers(opts.headers || undefined);
    if (sidecarToken && !headers.has('X-Sidecar-Token')) {
      headers.set('X-Sidecar-Token', sidecarToken);
    }
    opts.headers = headers;
    return window.fetch(path, {
      ...opts,
      mode: 'same-origin',
      credentials: 'same-origin',
      redirect: 'error',
    });
  }

  async function bridgeApiFetch(path, options = {}, retried = false) {
    const opts = options && typeof options === 'object' ? { ...options } : {};
    const method = String(opts.method || 'GET').toUpperCase();
    const headers = new Headers(opts.headers || undefined);
    if (sidecarToken && !headers.has('X-Sidecar-Token')) {
      headers.set('X-Sidecar-Token', sidecarToken);
    }
    if (method !== 'GET' && method !== 'HEAD') {
      if (!state.csrfToken) {
        try {
          await fetchState(false);
        } catch {
          // Proceed so the server returns the authoritative status
        }
      }
      if (state.csrfToken && (retried || !headers.has('X-CSRF-Token'))) {
        headers.set('X-CSRF-Token', state.csrfToken);
      }
      if (opts.body === undefined || opts.body === null || opts.body === '') {
        if (!headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        opts.body = JSON.stringify({ csrfToken: state.csrfToken });
      } else if (typeof opts.body === 'string') {
        try {
          const parsed = JSON.parse(opts.body);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            if (state.csrfToken && (retried || !parsed.csrfToken)) {
              parsed.csrfToken = state.csrfToken;
            }
            opts.body = JSON.stringify(parsed);
            if (!headers.has('Content-Type')) {
              headers.set('Content-Type', 'application/json');
            }
          }
        } catch {
          // Preserve non-JSON payloads verbatim
        }
      }
    }
    opts.headers = headers;
    const res = await sidecarFetch(path, opts);
    if (res.status === 403 && !retried && method !== 'GET' && method !== 'HEAD') {
      const probe = await res.clone().json().catch(() => null);
      if (probe && probe.code === 'INVALID_CSRF') {
        await fetchState(false);
        return bridgeApiFetch(path, options, true);
      }
    }
    return res;
  }

  window.__AGY_SIDECAR_TOKEN__ = sidecarToken;
  window.__AGY_GUISE_API_FETCH__ = (path, options) => bridgeApiFetch(path, options, false);

  const state = {
    version: '0.6.0',
    preview: false,
    csrfToken: '',
    runtime: { connected: false, port: null, targetCount: 0, targets: [] },
    config: {},
    activeTab: 'appearance',
    pendingRequests: 0,
    isDraggingSlider: false,
    resetStage: 'idle',
    resetTimer: 0,
    statusTimer: 0,
    statusActive: false,
    exportOpen: false,
    importOpen: false,
    wallpaperId: '',
    wallpaperDataUrl: '',
    wallpaperMime: '',
    wallpaperLoading: false,
    wallpaperBusy: false,
    update: null,
    updateDismissedTag: '',
    restartingTimer: null,
    updateAttempted: false,
    updateChecking: false,
    restartTimedOut: false,
    adAstraStatus: {
      available: false,
      panelAvailable: null,
      loaded: false,
      config: null,
      runtimeState: null,
    },
  };

  const dom = {
    header: document.getElementById('app-header'),
    engineBar: document.getElementById('engine-bar'),
    engineSeg: document.getElementById('engine-seg'),
    engineButtons: {
      guise: document.getElementById('engine-btn-guise'),
      'ad-astra': document.getElementById('engine-btn-ad-astra'),
    },
    version: document.getElementById('app-version'),
    updateBar: document.getElementById('update-bar'),
    updateText: document.getElementById('update-text'),
    updateApplyBtn: document.getElementById('update-apply-btn'),
    updateDismissBtn: document.getElementById('update-dismiss-btn'),
    connBadge: document.getElementById('conn-badge'),
    connBadgeText: document.getElementById('conn-badge-text'),
    connSubbar: document.getElementById('conn-subbar'),
    tabBar: document.getElementById('tab-bar'),
    tabList: document.getElementById('tab-list'),
    adAstraStage: document.getElementById('ad-astra-stage'),
    adAstraFrame: document.getElementById('ad-astra-studio-frame'),
    adAstraFallback: document.getElementById('ad-astra-fallback'),
    adAstraRetryBtn: document.getElementById('ad-astra-retry-btn'),
    adAstraBackGuiseBtn: document.getElementById('ad-astra-back-guise-btn'),
    panelBody: document.getElementById('panel-body'),
    footer: document.getElementById('app-footer'),
    tabPanels: {
      appearance: document.getElementById('panel-appearance'),
      atmosphere: document.getElementById('panel-atmosphere'),
      mascot: document.getElementById('panel-mascot'),
    },
    tabButtons: {
      appearance: document.getElementById('tab-btn-appearance'),
      atmosphere: document.getElementById('tab-btn-atmosphere'),
      mascot: document.getElementById('tab-btn-mascot'),
    },
    exportBar: document.getElementById('export-bar'),
    exportBarInner: document.getElementById('export-bar-inner'),
    exportTextarea: document.getElementById('export-textarea'),
    exportCopyBtn: document.getElementById('export-copy-btn'),
    exportDownloadBtn: document.getElementById('export-download-btn'),
    exportCloseBtn: document.getElementById('export-close-btn'),
    importBar: document.getElementById('import-bar'),
    importBarInner: document.getElementById('import-bar-inner'),
    importTextarea: document.getElementById('import-textarea'),
    importFileInput: document.getElementById('import-file-input'),
    importFileBtn: document.getElementById('import-file-btn'),
    importApplyBtn: document.getElementById('import-apply-btn'),
    importCloseBtn: document.getElementById('import-close-btn'),
    resetBtn: document.getElementById('reset-btn'),
    exportBtn: document.getElementById('export-btn'),
    importBtn: document.getElementById('import-btn'),
    checkUpdateBtn: document.getElementById('check-update-btn'),
    metaHint: document.getElementById('meta-hint'),
  };

  const controls = {
    buttonsByKey: {
      engineMode: {},
      theme: {},
      accent: {},
      corners: {},
      fontFamily: {},
      readingWidth: {},
      bubbleStyle: {},
      surfaceBlur: {},
      auraTone: {},
      auraScope: {},
      auraSpeed: {},
      chatRipple: {},
      rippleStyle: {},
      rippleCharset: {},
      rippleScope: {},
      rippleDensity: {},
      rippleSpeed: {},
      reducedMotion: {},
      mascot: {},
      mascotHabitat: {},
      bgMode: {},
      bgTone: {},
    },
    presetButtons: {},
    showcaseButtons: {},
    mascotRoleButtons: {},
    mascotActionButtons: {},
    switchesByKey: {},
    switchDefaults: {},
    slidersByKey: {},
    sliderTimers: {},
    customAccentTimer: 0,
    accentNameEl: null,
    accentClearBtn: null,
    customAccentBtn: null,
    customAccentPip: null,
    customAccentInput: null,
    customHexTextInput: null,
    customHexClearBtn: null,
    auraToneNameEl: null,
    mascotBadgeEl: null,
    mascotCodeEl: null,
    habitatNameEl: null,
    mascotActionHintEl: null,
    auraSubWrap: null,
    auraSubInner: null,
    auraToneWrap: null,
    auraToneInner: null,
    rippleSubWrap: null,
    rippleSubInner: null,
    rippleCharsetWrap: null,
    rippleCharsetInner: null,
    rippleInteractiveOnlyWrap: null,
    rippleInteractiveOnlyInner: null,
    pulseSubWrap: null,
    pulseSubInner: null,
    bgWallpaperWrap: null,
    bgWallpaperInner: null,
    bgCommonWrap: null,
    bgCommonInner: null,
    bgBlurWrap: null,
    bgBlurInner: null,
    bgToneWrap: null,
    bgToneInner: null,
    bgTintStrengthWrap: null,
    bgTintStrengthInner: null,
    wallpaperDropZone: null,
    wallpaperPreviewImg: null,
    wallpaperEmptyEl: null,
    wallpaperMetaEl: null,
    wallpaperPickBtn: null,
    wallpaperClearBtn: null,
    wallpaperFileInput: null,
    bgPaletteRow: null,
    bgPaletteSwatchesEl: null,
    bgPaletteBadgeEl: null,
  };

  function renderFooterHint() {
    if (!dom.metaHint || state.statusActive) return;
    dom.metaHint.textContent = DEFAULT_HINT;
    dom.metaHint.classList.remove('is-ok', 'is-err', 'is-warn');
  }

  function showFooterStatus(text, kind, durationMs) {
    if (!dom.metaHint) return;
    if (state.statusTimer) {
      clearTimeout(state.statusTimer);
      state.statusTimer = 0;
    }
    state.statusActive = true;
    dom.metaHint.textContent = text;
    dom.metaHint.classList.remove('is-ok', 'is-err', 'is-warn');
    if (kind === 'err') dom.metaHint.classList.add('is-err');
    else if (kind === 'warn') dom.metaHint.classList.add('is-warn');
    else dom.metaHint.classList.add('is-ok');

    state.statusTimer = setTimeout(() => {
      state.statusTimer = 0;
      state.statusActive = false;
      renderFooterHint();
    }, durationMs || 1800);
  }

  function syncThemeAttrs(cfg) {
    const root = document.documentElement;
    const themeName = cfg.theme || 'obsidian';
    const baseLight = isLightTheme(themeName);
    let effectiveLight = baseLight;
    if (cfg.bgMode === 'wallpaper' && cfg.bgAutoPalette !== false && cfg.bgPalette) {
      const tone = cfg.bgTone || 'auto';
      effectiveLight = tone === 'light'
        ? true
        : (tone === 'dark' ? false : cfg.bgPalette.mode === 'light');
    }
    root.setAttribute('data-theme', themeName);
    if (effectiveLight) {
      root.setAttribute('data-effective-light', '1');
    } else {
      root.removeAttribute('data-effective-light');
    }
    root.setAttribute('data-accent', cfg.accent || 'cobalt');
    root.setAttribute('data-corners', cfg.corners || 'balanced');
    root.setAttribute('data-blur', cfg.surfaceBlur || 'standard');
    root.setAttribute('data-engine', cfg.engineMode === 'ad-astra' ? 'ad-astra' : 'guise');

    const customHex = normalizeHex(cfg.customAccent);
    if (customHex) {
      root.style.setProperty('--d-accent', customHex);
      root.style.setProperty('--d-accent-fg', contrastFg(customHex));
    } else {
      root.style.removeProperty('--d-accent');
      root.style.removeProperty('--d-accent-fg');
    }
  }

  function syncRuntimeStatus() {
    if (dom.version) {
      dom.version.textContent = `v${state.version || '0.6.0'}`;
    }
    const badge = dom.connBadge;
    const textEl = dom.connBadgeText;
    const subbar = dom.connSubbar;
    if (!badge || !textEl) return;

    badge.classList.remove('is-connected', 'is-preview', 'is-waiting');
    if (state.preview) {
      badge.classList.add('is-preview');
      textEl.textContent = '预览模式';
      badge.title = '预览模式：配置变更仅保留在当前页面内存中';
      if (subbar) subbar.classList.add('is-hidden');
      return;
    }

    const rt = state.runtime || {};
    if (rt.connected) {
      const count = Number(rt.targetCount) || 0;
      badge.classList.add('is-connected');
      textEl.textContent = `已连接 · ${count} 窗口`;
      badge.title = rt.port
        ? `已连接 CDP 端口 ${rt.port}（共 ${count} 个活跃窗口）`
        : `已连接 ${count} 个活跃窗口`;
      if (subbar) subbar.classList.add('is-hidden');
      return;
    }

    badge.classList.add('is-waiting');
    textEl.textContent = '等待页面连接';
    badge.title = '未检测到 CDP 调试连接，请确认 AGY 已启动远程调试端口（--remote-debugging-port）';
    if (subbar) subbar.classList.remove('is-hidden');
  }

  function waitForRestartReload(previousVersion) {
    if (state.restartingTimer) return;
    const startedAt = Date.now();
    let sawDisconnect = false;
    let inFlight = false;

    state.restartingTimer = setInterval(async () => {
      if (Date.now() - startedAt >= 15000) {
        clearInterval(state.restartingTimer);
        state.restartingTimer = null;
        state.restartTimedOut = true;
        if (dom.updateBar) {
          dom.updateBar.classList.remove('is-hidden', 'is-error');
        }
        if (dom.updateText) {
          dom.updateText.textContent = '更新完成，请重新打开面板生效';
        }
        if (dom.updateApplyBtn) {
          dom.updateApplyBtn.disabled = true;
          dom.updateApplyBtn.classList.add('is-hidden');
        }
        if (dom.updateDismissBtn) {
          dom.updateDismissBtn.classList.remove('is-hidden');
        }
        return;
      }

      if (inFlight) return;
      inFlight = true;
      try {
        const res = await sidecarFetch('/api/state', { method: 'GET' });
        if (!res.ok) {
          sawDisconnect = true;
          return;
        }
        const data = await res.json();
        const newerVersion = Boolean(data?.version && previousVersion && data.version !== previousVersion);
        const recovered = Boolean(sawDisconnect && data?.version);
        if (newerVersion || recovered) {
          clearInterval(state.restartingTimer);
          state.restartingTimer = null;
          window.location.reload();
        }
      } catch {
        sawDisconnect = true;
      } finally {
        inFlight = false;
      }
    }, 1200);
  }

  function syncUpdateUI() {
    const u = state.update;
    const hasUpdate = Boolean(!state.preview && u && u.hasUpdate);
    if (dom.version) {
      dom.version.classList.toggle('has-update', hasUpdate);
      dom.version.title = hasUpdate && u.latestVersion
        ? `发现新版本 v${u.latestVersion}，点击检查`
        : '点击检查更新';
    }
    if (dom.checkUpdateBtn) {
      dom.checkUpdateBtn.classList.toggle('has-update', hasUpdate);
      dom.checkUpdateBtn.title = hasUpdate && u.latestVersion
        ? `发现新版本 v${u.latestVersion}`
        : '检查新版本';
    }

    if (state.restartTimedOut) return;
    if (!dom.updateBar || !dom.updateText || !dom.updateApplyBtn || !dom.updateDismissBtn) return;

    if (state.preview || !u) {
      dom.updateBar.classList.add('is-hidden');
      dom.updateBar.classList.remove('is-error');
      return;
    }

    const status = u.status;
    if (status === 'available' && u.tag !== state.updateDismissedTag) {
      dom.updateBar.classList.remove('is-hidden', 'is-error');
      dom.updateText.textContent = `发现新版本 v${u.latestVersion || ''}`;
      dom.updateApplyBtn.disabled = false;
      dom.updateApplyBtn.textContent = '一键更新';
      dom.updateApplyBtn.classList.remove('is-hidden');
      dom.updateDismissBtn.classList.remove('is-hidden');
      return;
    }

    if (status === 'updating') {
      dom.updateBar.classList.remove('is-hidden', 'is-error');
      dom.updateText.textContent = `正在下载并安装 v${u.latestVersion || u.installedVersion || ''}...`;
      dom.updateApplyBtn.disabled = true;
      dom.updateApplyBtn.textContent = '更新中...';
      dom.updateApplyBtn.classList.remove('is-hidden');
      dom.updateDismissBtn.classList.add('is-hidden');
      return;
    }

    if (status === 'restarting') {
      dom.updateBar.classList.remove('is-hidden', 'is-error');
      dom.updateText.textContent = `已更新至 v${u.installedVersion || u.latestVersion || ''}，正在重启面板...`;
      dom.updateApplyBtn.disabled = true;
      dom.updateApplyBtn.textContent = '重启中...';
      dom.updateApplyBtn.classList.remove('is-hidden');
      dom.updateDismissBtn.classList.add('is-hidden');
      waitForRestartReload(state.version);
      return;
    }

    if (
      status === 'error' &&
      (u.hasUpdate || state.updateAttempted) &&
      (state.updateAttempted || (u.tag || 'dismissed') !== state.updateDismissedTag)
    ) {
      dom.updateBar.classList.remove('is-hidden');
      dom.updateBar.classList.add('is-error');
      dom.updateText.textContent = `更新失败：${u.error || '请重试'}`;
      dom.updateApplyBtn.disabled = false;
      dom.updateApplyBtn.textContent = '重试';
      dom.updateApplyBtn.classList.remove('is-hidden');
      dom.updateDismissBtn.classList.remove('is-hidden');
      return;
    }

    dom.updateBar.classList.add('is-hidden');
    dom.updateBar.classList.remove('is-error');
  }

  async function fetchWallpaperAsset(expectedId) {
    if (state.wallpaperLoading) return;
    state.wallpaperLoading = true;
    try {
      const res = await sidecarFetch('/api/wallpaper', { method: 'GET' });
      const data = await res.json();
      if (!res.ok) return;
      const wp = data?.wallpaper || null;
      if (wp && wp.dataUrl) {
        state.wallpaperId = wp.id || expectedId || '';
        state.wallpaperDataUrl = wp.dataUrl;
        state.wallpaperMime = wp.mime || '';
      } else {
        state.wallpaperId = '';
        state.wallpaperDataUrl = '';
        state.wallpaperMime = '';
      }
      syncWallpaperPreview(state.config);
    } catch {
      // Ignore transient wallpaper fetch failure; next poll retries if id differs
    } finally {
      state.wallpaperLoading = false;
    }
  }

  async function fetchState(applyConfig) {
    const res = await sidecarFetch('/api/state', { method: 'GET' });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    state.version = data.version || state.version;
    state.preview = Boolean(data.preview);
    state.csrfToken = data.csrfToken || state.csrfToken;
    state.runtime = data.runtime || state.runtime;
    syncRuntimeStatus();
    if (data.update) {
      state.update = data.update;
    }
    syncUpdateUI();

    const meta = data.wallpaperMeta || null;
    const metaId = meta && typeof meta.id === 'string' ? meta.id : '';
    if (!metaId) {
      if (state.wallpaperId || state.wallpaperDataUrl) {
        state.wallpaperId = '';
        state.wallpaperDataUrl = '';
        state.wallpaperMime = '';
        syncWallpaperPreview(state.config);
      }
    } else if (metaId !== state.wallpaperId || !state.wallpaperDataUrl) {
      void fetchWallpaperAsset(metaId);
    }

    if (applyConfig && data.config && typeof data.config === 'object') {
      state.config = data.config;
      syncControls(state.config);
    }
    void fetchAdAstraStatus();
    return data;
  }

  async function requestApi(method, path, payload, retried) {
    state.pendingRequests += 1;
    try {
      const body = JSON.stringify({
        ...(payload || {}),
        csrfToken: state.csrfToken,
      });
      const res = await sidecarFetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data?.code === 'INVALID_CSRF' && !retried) {
        await fetchState(false);
        return requestApi(method, path, payload, true);
      }
      if (!res.ok) {
        const err = new Error(data?.error || `请求失败 (${res.status})`);
        err.data = data;
        throw err;
      }
      return data;
    } finally {
      state.pendingRequests = Math.max(0, state.pendingRequests - 1);
    }
  }

  function postApi(path, payload, retried) {
    return requestApi('POST', path, payload, retried);
  }

  async function fetchAdAstraStatus() {
    try {
      const res = await sidecarFetch('/api/ad-astra/status', { method: 'GET' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) return;
      state.adAstraStatus = {
        ...state.adAstraStatus,
        available: Boolean(data.available),
        panelAvailable: typeof data.panelAvailable === 'boolean' ? data.panelAvailable : null,
        loaded: true,
        config: data.config || null,
        runtimeState: data.runtimeState || null,
      };
      syncAdAstraStage(state.config);
    } catch {
      // Ignore transient status fetch error; next poll retries
    }
  }

  function syncAdAstraStage(cfg) {
    const c = cfg || state.config || {};
    const isAdAstra = c.engineMode === 'ad-astra';

    if (dom.adAstraStage) {
      dom.adAstraStage.classList.toggle('is-hidden', !isAdAstra);
      dom.adAstraStage.setAttribute('aria-hidden', isAdAstra ? 'false' : 'true');
    }
    if (dom.header) dom.header.classList.toggle('is-hidden', isAdAstra);
    if (dom.tabBar) dom.tabBar.classList.toggle('is-hidden', isAdAstra);
    if (dom.panelBody) dom.panelBody.classList.toggle('is-hidden', isAdAstra);
    if (dom.footer) dom.footer.classList.toggle('is-hidden', isAdAstra);

    if (isAdAstra) {
      if (state.exportOpen) setExportOpen(false);
      if (state.importOpen) setImportOpen(false);
    }

    const panelMissing =
      state.adAstraStatus.loaded && state.adAstraStatus.panelAvailable === false;

    if (dom.adAstraFallback) {
      dom.adAstraFallback.classList.toggle('is-hidden', !isAdAstra || !panelMissing);
    }
    if (dom.adAstraFrame) {
      const showFrame = isAdAstra && !panelMissing;
      dom.adAstraFrame.classList.toggle('is-hidden', !showFrame);
      if (showFrame) {
        if (dom.adAstraFrame.getAttribute('src') !== AD_ASTRA_STUDIO_URL) {
          dom.adAstraFrame.setAttribute('src', AD_ASTRA_STUDIO_URL);
        }
      } else if (panelMissing && dom.adAstraFrame.hasAttribute('src')) {
        dom.adAstraFrame.removeAttribute('src');
      }
    }
  }

  async function commitPatch(patch, statusText) {
    state.config = { ...state.config, ...patch };
    syncControls(state.config);
    try {
      const res = await postApi('/api/config', { patch });
      if (res && res.config && !state.isDraggingSlider && state.pendingRequests === 0) {
        state.config = res.config;
        syncControls(state.config);
      }
      if (statusText) showFooterStatus(statusText, 'ok', 1500);
    } catch (err) {
      showFooterStatus(err?.message || '保存失败', 'err', 2200);
    }
  }

  function setSliderVisual(spec, val) {
    const clamped = Math.max(spec.min, Math.min(spec.max, Math.round(val)));
    const pct = ((clamped - spec.min) / (spec.max - spec.min)) * 100;
    if (String(spec.input.value) !== String(clamped)) {
      spec.input.value = String(clamped);
    }
    spec.input.style.setProperty('--pct', `${pct.toFixed(1)}%`);
    spec.valueEl.textContent = `${clamped}${spec.unit || '%'}`;
  }

  function isPresetActive(preset, cfg, encodedMascot, customHex) {
    const p = preset.patch;
    const keys = Object.keys(p);
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      if (k === 'customAccent') {
        if (customHex !== p.customAccent) return false;
      } else if (k === 'mascot') {
        if (encodedMascot !== p.mascot) return false;
      } else if (cfg[k] !== p[k]) {
        return false;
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
    if (controls.accentNameEl) {
      if (customHex) {
        controls.accentNameEl.textContent = customHex;
        controls.accentNameEl.classList.add('is-hex');
      } else {
        controls.accentNameEl.textContent = findLabel(ACCENTS, cfg.accent || 'cobalt') || '钴蓝';
        controls.accentNameEl.classList.remove('is-hex');
      }
    }
    if (controls.accentClearBtn) {
      controls.accentClearBtn.classList.toggle('is-hidden', !customHex);
    }
    if (controls.customHexClearBtn) {
      controls.customHexClearBtn.classList.toggle('is-hidden', !customHex);
    }
    if (controls.customAccentPip) {
      if (customHex) {
        controls.customAccentPip.style.setProperty('--swatch-custom-bg', customHex);
      } else {
        controls.customAccentPip.style.removeProperty('--swatch-custom-bg');
      }
    }
    if (controls.customAccentInput) {
      const pickerHex = customHex || '#3B82F6';
      if (controls.customAccentInput.value.toUpperCase() !== pickerHex) {
        controls.customAccentInput.value = pickerHex.toLowerCase();
      }
    }
    if (controls.customHexTextInput && document.activeElement !== controls.customHexTextInput) {
      controls.customHexTextInput.value = customHex || '';
      controls.customHexTextInput.classList.remove('is-invalid');
    }
  }

  function isSwitchChecked(key, cfg) {
    const raw = cfg ? cfg[key] : undefined;
    if (controls.switchDefaults[key]) {
      return raw !== false;
    }
    return Boolean(raw);
  }

  function syncWallpaperPreview(cfg) {
    const c = cfg || state.config || {};
    const hasWp = Boolean(state.wallpaperDataUrl);
    if (controls.wallpaperDropZone) {
      controls.wallpaperDropZone.classList.toggle('has-image', hasWp);
    }
    if (controls.wallpaperPreviewImg) {
      if (hasWp) {
        if (controls.wallpaperPreviewImg.src !== state.wallpaperDataUrl) {
          controls.wallpaperPreviewImg.src = state.wallpaperDataUrl;
        }
        controls.wallpaperPreviewImg.classList.remove('is-hidden');
      } else {
        controls.wallpaperPreviewImg.removeAttribute('src');
        controls.wallpaperPreviewImg.classList.add('is-hidden');
      }
    }
    if (controls.wallpaperEmptyEl) {
      controls.wallpaperEmptyEl.classList.toggle('is-hidden', hasWp);
    }
    if (controls.wallpaperPickBtn) {
      controls.wallpaperPickBtn.textContent = hasWp ? '更换图片' : '选择图片';
      controls.wallpaperPickBtn.disabled = state.wallpaperBusy;
    }
    if (controls.wallpaperClearBtn) {
      const canClear = hasWp || Boolean(c.bgWallpaperId);
      controls.wallpaperClearBtn.disabled = state.wallpaperBusy || !canClear;
    }
    if (controls.wallpaperMetaEl) {
      controls.wallpaperMetaEl.textContent = c.bgWallpaperId || state.wallpaperId || '';
    }

    if (controls.bgPaletteRow && controls.bgPaletteSwatchesEl && controls.bgPaletteBadgeEl) {
      const pal = c.bgPalette && typeof c.bgPalette === 'object' ? c.bgPalette : null;
      if (pal && pal.surface && pal.primary && pal.secondary && pal.c1 && pal.c3) {
        controls.bgPaletteRow.classList.remove('is-hidden');
        const keys = [
          ['surface', '背景基底'],
          ['primary', '主强调色'],
          ['secondary', '辅强调色'],
          ['c1', '棱镜色 1'],
          ['c3', '棱镜色 3'],
        ];
        controls.bgPaletteSwatchesEl.replaceChildren();
        keys.forEach(([k, label]) => {
          const sw = el('span', 'palette-swatch');
          sw.style.backgroundColor = pal[k];
          sw.title = `${label}: ${pal[k]}`;
          controls.bgPaletteSwatchesEl.appendChild(sw);
        });
        controls.bgPaletteBadgeEl.textContent = pal.mode === 'light' ? '偏浅' : '偏深';
      } else {
        controls.bgPaletteRow.classList.add('is-hidden');
        controls.bgPaletteSwatchesEl.replaceChildren();
        controls.bgPaletteBadgeEl.textContent = '';
      }
    }
  }

  function syncControls(cfg) {
    const c = cfg || {};
    syncThemeAttrs(c);

    const mascotState = parseMascot(c.mascot);
    const encodedMascot = encodeMascot(mascotState);
    const customHex = normalizeHex(c.customAccent);

    Object.keys(controls.buttonsByKey).forEach((key) => {
      const map = controls.buttonsByKey[key];
      const val = key === 'mascot'
        ? encodedMascot
        : (key === 'engineMode'
          ? (c.engineMode === 'ad-astra' ? 'ad-astra' : 'guise')
          : (key === 'accent' && customHex ? '__custom__' : c[key]));
      const itemKeys = Object.keys(map);
      const hasMatch = itemKeys.some((itemId) => itemId === val);
      itemKeys.forEach((itemId, idx) => {
        const active = itemId === val;
        const btn = map[itemId];
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-checked', active ? 'true' : 'false');
        btn.tabIndex = (active || (!hasMatch && idx === 0)) ? 0 : -1;
      });
    });

    PRESETS.forEach((preset) => {
      const btn = controls.presetButtons[preset.id];
      if (!btn) return;
      const matched = isPresetActive(preset, c, encodedMascot, customHex);
      btn.classList.toggle('active', matched);
      btn.setAttribute('aria-pressed', matched ? 'true' : 'false');
    });

    SHOWCASE_THEMES.forEach((item) => {
      const card = controls.showcaseButtons[item.id];
      if (!card) return;
      const matched = isShowcaseActive(item, c);
      card.classList.toggle('active', matched);
      card.setAttribute('aria-pressed', matched ? 'true' : 'false');
    });

    syncAccentDisplay(c, customHex);

    if (controls.auraToneNameEl) {
      controls.auraToneNameEl.textContent = findLabel(AURA_TONES, c.auraTone || 'follow') || '跟随';
    }
    if (controls.habitatNameEl) {
      controls.habitatNameEl.textContent = findLabel(MASCOT_HABITATS, c.mascotHabitat || 'auto') || '自动';
    }

    const isCustomMascot = encodedMascot.startsWith('r:');
    if (controls.mascotBadgeEl) {
      if (isCustomMascot) {
        controls.mascotBadgeEl.textContent = `自定义 · ${encodedMascot}`;
        controls.mascotBadgeEl.classList.remove('is-hidden');
      } else {
        controls.mascotBadgeEl.textContent = '';
        controls.mascotBadgeEl.classList.add('is-hidden');
      }
    }
    if (controls.mascotCodeEl) {
      controls.mascotCodeEl.textContent = encodedMascot;
    }

    Object.keys(controls.mascotRoleButtons).forEach((roleId) => {
      const prop = roleId === 'm' ? 'minis' : roleId;
      const active = Boolean(mascotState[prop]);
      controls.mascotRoleButtons[roleId].classList.toggle('active', active);
      controls.mascotRoleButtons[roleId].setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const mascotOff = encodedMascot === 'off';
    Object.keys(controls.mascotActionButtons).forEach((actId) => {
      controls.mascotActionButtons[actId].disabled = mascotOff;
    });
    if (controls.mascotActionHintEl) {
      controls.mascotActionHintEl.textContent = mascotOff ? '请先启用任意桌宠' : '点击触发实时动作';
    }

    Object.keys(controls.switchesByKey).forEach((key) => {
      const checked = isSwitchChecked(key, c);
      controls.switchesByKey[key].setAttribute('aria-checked', checked ? 'true' : 'false');
    });

    Object.keys(controls.slidersByKey).forEach((key) => {
      const spec = controls.slidersByKey[key];
      const raw = c[key];
      const val = typeof raw === 'number' && Number.isFinite(raw) ? raw : spec.fallback;
      setSliderVisual(spec, val);
    });

    const auraOn = Boolean(c.bottomAura);
    const rippleOn = Boolean(c.chatRipple && c.chatRipple !== 'off');
    const rippleStyleVal = c.rippleStyle || 'ripple';
    const ripplePointerOn = c.ripplePointer !== false;
    const pulseOn = Boolean(c.pulseSkin);
    const bgMode = c.bgMode || 'none';
    const bgAutoPalette = c.bgAutoPalette !== false;

    setCollapseState(controls.auraSubWrap, controls.auraSubInner, auraOn);
    setCollapseState(controls.rippleSubWrap, controls.rippleSubInner, rippleOn);
    setCollapseState(controls.rippleCharsetWrap, controls.rippleCharsetInner, rippleOn && rippleStyleVal === 'ripple');
    setCollapseState(controls.rippleInteractiveOnlyWrap, controls.rippleInteractiveOnlyInner, rippleOn && ripplePointerOn);
    setCollapseState(controls.auraToneWrap, controls.auraToneInner, auraOn || rippleOn);
    setCollapseState(controls.pulseSubWrap, controls.pulseSubInner, pulseOn);
    setCollapseState(controls.bgWallpaperWrap, controls.bgWallpaperInner, bgMode === 'wallpaper');
    setCollapseState(controls.bgCommonWrap, controls.bgCommonInner, bgMode !== 'none');
    setCollapseState(controls.bgBlurWrap, controls.bgBlurInner, bgMode === 'wallpaper');
    setCollapseState(controls.bgToneWrap, controls.bgToneInner, bgMode === 'wallpaper' && bgAutoPalette);
    setCollapseState(controls.bgTintStrengthWrap, controls.bgTintStrengthInner, bgMode === 'wallpaper' && bgAutoPalette);

    syncWallpaperPreview(c);
    syncAdAstraStage(c);

    if (state.exportOpen && dom.exportTextarea) {
      dom.exportTextarea.value = JSON.stringify(c, null, 2);
    }
  }

  function buildGroup(title) {
    const group = el('div', 'group');
    group.appendChild(el('div', 'group-title', title));
    const card = el('div', 'group-card');
    group.appendChild(card);
    return { group, card };
  }

  function wrapCardRow(node, hasDivider) {
    const wrap = el('div', hasDivider ? 'card-row has-divider' : 'card-row');
    wrap.appendChild(node);
    return wrap;
  }

  function buildCollapseBlock(contentEl) {
    const wrap = el('div', 'sub-collapse');
    const inner = el('div', 'sub-collapse-inner');
    if (Array.isArray(contentEl)) {
      contentEl.forEach((child) => inner.appendChild(child));
    } else if (contentEl) {
      inner.appendChild(contentEl);
    }
    wrap.appendChild(inner);
    return { wrap, inner };
  }

  function buildSegmentedControl(key, label, items, fullWidth, useCornerIcons) {
    const seg = el('div', fullWidth ? 'seg seg-full' : 'seg');
    seg.setAttribute('aria-label', label);
    const entries = [];

    const selectItem = (item) => {
      commitPatch({ [key]: item.id });
    };

    items.forEach((item) => {
      const btn = el('button', 'seg-btn');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      if (useCornerIcons) {
        btn.appendChild(createCornerSvg(item.id));
        btn.appendChild(el('span', '', item.label));
      } else {
        btn.textContent = item.label;
      }
      if (item.hint) {
        btn.setAttribute('aria-label', item.hint);
        btn.title = item.hint;
      }
      btn.addEventListener('click', () => selectItem(item));
      controls.buttonsByKey[key][item.id] = btn;
      entries.push({ item, btn });
      seg.appendChild(btn);
    });

    bindRadiogroupNav(seg, entries, selectItem);
    return seg;
  }

  function buildSegmentedRow(label, key, items, options = {}) {
    const row = el('div', options.stackOnNarrow ? 'row row-stack-narrow' : 'row');
    if (options.subLabel) {
      const wrap = el('div', 'row-label-wrap');
      wrap.appendChild(el('span', 'row-title', label));
      wrap.appendChild(el('span', 'row-sub', options.subLabel));
      row.appendChild(wrap);
    } else {
      row.appendChild(el('span', 'row-title', label));
    }
    row.appendChild(buildSegmentedControl(key, label, items, false, Boolean(options.cornerIcons)));
    return row;
  }

  function buildToggle(title, desc, key, defaultOn) {
    const row = el('div', 'toggle-row');
    const textWrap = el('div', 'toggle-text');
    textWrap.appendChild(el('span', 'row-title', title));
    if (desc) {
      textWrap.appendChild(el('span', 'row-desc', desc));
    }
    row.appendChild(textWrap);

    const sw = el('button', 'switch');
    sw.type = 'button';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-label', title);
    sw.setAttribute('aria-checked', defaultOn ? 'true' : 'false');

    controls.switchDefaults[key] = Boolean(defaultOn);

    row.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = !isSwitchChecked(key, state.config);
      commitPatch({ [key]: next });
    });

    controls.switchesByKey[key] = sw;
    row.appendChild(sw);
    return row;
  }

  function buildSlider(title, key, min, max, fallback, unit = '%') {
    const row = el('div', 'slider-row');
    const head = el('div', 'slider-head');
    head.appendChild(el('span', 'row-title', title));
    const valueEl = el('span', 'slider-val', `${fallback}${unit}`);
    head.appendChild(valueEl);

    const input = el('input', 'slider');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    input.value = String(fallback);
    input.setAttribute('aria-label', title);

    const spec = { input, valueEl, min, max, fallback, unit };
    controls.slidersByKey[key] = spec;

    const startDrag = () => {
      state.isDraggingSlider = true;
      row.classList.add('is-dragging');
    };
    const endDrag = () => {
      state.isDraggingSlider = false;
      row.classList.remove('is-dragging');
    };

    input.addEventListener('pointerdown', startDrag);
    input.addEventListener('pointerup', endDrag);
    input.addEventListener('pointercancel', endDrag);
    input.addEventListener('blur', endDrag);

    input.addEventListener('input', () => {
      const val = Math.round(Number(input.value));
      setSliderVisual(spec, val);
      state.config = { ...state.config, [key]: val };
      if (controls.sliderTimers[key]) clearTimeout(controls.sliderTimers[key]);
      controls.sliderTimers[key] = setTimeout(() => {
        controls.sliderTimers[key] = 0;
        commitPatch({ [key]: val });
      }, 80);
    });

    input.addEventListener('change', () => {
      endDrag();
      if (controls.sliderTimers[key]) {
        clearTimeout(controls.sliderTimers[key]);
        controls.sliderTimers[key] = 0;
      }
      const val = Math.round(Number(input.value));
      commitPatch({ [key]: val });
    });

    row.appendChild(head);
    row.appendChild(input);
    return row;
  }

  function buildPresetGrid() {
    const grid = el('div', 'preset-grid');
    grid.setAttribute('aria-label', '快捷预设');
    PRESETS.forEach((preset) => {
      const btn = el('button', 'preset-btn', preset.label);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        commitPatch({ ...preset.patch }, `已应用「${preset.label}」`);
      });
      controls.presetButtons[preset.id] = btn;
      grid.appendChild(btn);
    });
    return grid;
  }

  function buildShowcaseGrid() {
    const grid = el('div', 'showcase-grid');
    grid.setAttribute('aria-label', 'AgyTheme 示例主题');
    SHOWCASE_THEMES.forEach((item) => {
      const card = el('button', 'showcase-card');
      card.type = 'button';
      card.setAttribute('aria-pressed', 'false');
      card.setAttribute('aria-label', `${item.label} - ${item.subtitle}`);
      card.title = item.hint || `${item.label} - ${item.subtitle}`;

      const strip = el('span', 'showcase-strip');
      strip.setAttribute('aria-hidden', 'true');
      strip.style.background = `linear-gradient(90deg, ${item.dots[0]} 0%, ${item.dots[1]} 55%, ${item.dots[2]} 100%)`;

      const body = el('span', 'showcase-body');
      const head = el('span', 'showcase-head');
      head.appendChild(el('span', 'showcase-title', item.label));

      const dots = el('span', 'showcase-dots');
      dots.setAttribute('aria-hidden', 'true');
      item.dots.forEach((hex) => {
        const dot = el('span', 'showcase-dot');
        dot.style.backgroundColor = hex;
        dots.appendChild(dot);
      });
      head.appendChild(dots);

      body.appendChild(head);
      body.appendChild(el('span', 'showcase-sub', item.subtitle));

      card.appendChild(strip);
      card.appendChild(body);
      card.addEventListener('click', () => {
        commitPatch({ ...item.patch }, `已应用「${item.label}」`);
      });
      controls.showcaseButtons[item.id] = card;
      grid.appendChild(card);
    });
    return grid;
  }

  function buildThemeCards() {
    const block = el('div', 'theme-block');
    const grid = el('div', 'theme-grid');
    grid.setAttribute('aria-label', '主题');
    const entries = [];

    const selectTheme = (item) => {
      commitPatch({ theme: item.id });
    };

    THEMES.forEach((item) => {
      const card = el('button', 'theme-card');
      card.type = 'button';
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', 'false');
      card.setAttribute('data-theme-preview', item.id);
      card.setAttribute('aria-label', `主题 ${item.label}`);
      if (item.hint) card.title = item.hint;

      const thumb = el('span', 'theme-thumb');
      thumb.setAttribute('aria-hidden', 'true');
      const side = el('span', 'theme-thumb-side');
      side.appendChild(el('span', 'theme-thumb-dot'));
      const main = el('span', 'theme-thumb-main');
      const bars = el('span', 'theme-thumb-bars');
      bars.appendChild(el('span', 'theme-thumb-bar b1'));
      bars.appendChild(el('span', 'theme-thumb-bar b2'));
      main.appendChild(bars);
      main.appendChild(el('span', 'theme-thumb-accent'));
      thumb.appendChild(side);
      thumb.appendChild(main);

      card.appendChild(thumb);
      card.appendChild(el('span', 'theme-name', item.label));
      card.addEventListener('click', () => selectTheme(item));

      controls.buttonsByKey.theme[item.id] = card;
      entries.push({ item, btn: card });
      grid.appendChild(card);
    });

    bindRadiogroupNav(grid, entries, selectTheme);
    block.appendChild(grid);
    return block;
  }

  function buildAccentRow() {
    const block = el('div', 'accent-block');
    const row = el('div', 'row');
    row.appendChild(el('span', 'row-title', '强调色'));

    const wrap = el('div', 'swatch-wrap');
    controls.accentNameEl = el('span', 'swatch-name', '钴蓝');

    controls.accentClearBtn = el('button', 'swatch-clear is-hidden', '×');
    controls.accentClearBtn.type = 'button';
    controls.accentClearBtn.setAttribute('aria-label', '清除自定义强调色');
    controls.accentClearBtn.title = '清除自定义强调色';

    const clearCustomAccent = () => {
      if (controls.customAccentTimer) {
        clearTimeout(controls.customAccentTimer);
        controls.customAccentTimer = 0;
      }
      if (controls.customHexTextInput) {
        controls.customHexTextInput.value = '';
        controls.customHexTextInput.classList.remove('is-invalid');
      }
      commitPatch({ customAccent: '' });
    };
    controls.accentClearBtn.addEventListener('click', clearCustomAccent);

    const list = el('div', 'swatches');
    list.setAttribute('aria-label', '强调色');
    const entries = [];

    const restoreAccentName = () => {
      syncAccentDisplay(state.config, normalizeHex(state.config.customAccent));
    };

    const selectAccent = (item) => {
      if (item.id === '__custom__') return;
      if (controls.customAccentTimer) {
        clearTimeout(controls.customAccentTimer);
        controls.customAccentTimer = 0;
      }
      commitPatch({ accent: item.id, customAccent: '' });
    };

    ACCENTS.forEach((item) => {
      const btn = el('button', 'swatch-dot');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('data-accent-key', item.id);
      btn.setAttribute('aria-label', `强调色 ${item.label}`);
      btn.title = item.label;
      btn.appendChild(el('span', 'swatch-pip'));

      btn.addEventListener('mouseenter', () => {
        if (controls.accentNameEl) {
          controls.accentNameEl.textContent = item.label;
          controls.accentNameEl.classList.remove('is-hex');
        }
      });
      btn.addEventListener('mouseleave', restoreAccentName);
      btn.addEventListener('focus', () => {
        if (controls.accentNameEl) {
          controls.accentNameEl.textContent = item.label;
          controls.accentNameEl.classList.remove('is-hex');
        }
      });
      btn.addEventListener('blur', restoreAccentName);
      btn.addEventListener('click', () => selectAccent(item));

      controls.buttonsByKey.accent[item.id] = btn;
      entries.push({ item, btn });
      list.appendChild(btn);
    });

    const customSlot = el('span', 'swatch-custom-slot');
    controls.customAccentBtn = el('button', 'swatch-dot swatch-custom');
    controls.customAccentBtn.type = 'button';
    controls.customAccentBtn.setAttribute('role', 'radio');
    controls.customAccentBtn.setAttribute('aria-checked', 'false');
    controls.customAccentBtn.setAttribute('aria-label', '自定义强调色');
    controls.customAccentPip = el('span', 'swatch-pip');
    controls.customAccentBtn.appendChild(controls.customAccentPip);

    controls.customAccentInput = el('input', 'color-picker-input');
    controls.customAccentInput.type = 'color';
    controls.customAccentInput.tabIndex = -1;
    controls.customAccentInput.value = '#3b82f6';
    controls.customAccentInput.setAttribute('aria-label', '选择自定义强调色');
    controls.customAccentInput.title = '选择自定义 Hex 强调色';

    const showCustomHoverName = () => {
      if (!controls.accentNameEl) return;
      const customHex = normalizeHex(state.config.customAccent);
      if (customHex) {
        controls.accentNameEl.textContent = customHex;
        controls.accentNameEl.classList.add('is-hex');
      } else {
        controls.accentNameEl.textContent = '自定义';
        controls.accentNameEl.classList.remove('is-hex');
      }
    };

    controls.customAccentBtn.addEventListener('focus', showCustomHoverName);
    controls.customAccentBtn.addEventListener('blur', restoreAccentName);
    controls.customAccentBtn.addEventListener('click', () => {
      if (controls.customAccentInput) controls.customAccentInput.click();
    });
    customSlot.addEventListener('mouseenter', showCustomHoverName);
    customSlot.addEventListener('mouseleave', restoreAccentName);

    const previewCustomHex = (hex) => {
      state.config = { ...state.config, customAccent: hex };
      syncThemeAttrs(state.config);
      syncAccentDisplay(state.config, hex);
      Object.keys(controls.buttonsByKey.accent).forEach((k) => {
        const active = k === '__custom__';
        controls.buttonsByKey.accent[k].classList.toggle('active', active);
        controls.buttonsByKey.accent[k].setAttribute('aria-checked', active ? 'true' : 'false');
        controls.buttonsByKey.accent[k].tabIndex = active ? 0 : -1;
      });
    };

    controls.customAccentInput.addEventListener('input', () => {
      const hex = normalizeHex(controls.customAccentInput.value);
      if (!hex) return;
      previewCustomHex(hex);
      if (controls.customHexTextInput) {
        controls.customHexTextInput.value = hex;
        controls.customHexTextInput.classList.remove('is-invalid');
      }
      if (controls.customAccentTimer) clearTimeout(controls.customAccentTimer);
      controls.customAccentTimer = setTimeout(() => {
        controls.customAccentTimer = 0;
        commitPatch({ customAccent: hex });
      }, 80);
    });

    controls.customAccentInput.addEventListener('change', () => {
      if (controls.customAccentTimer) {
        clearTimeout(controls.customAccentTimer);
        controls.customAccentTimer = 0;
      }
      const hex = normalizeHex(controls.customAccentInput.value);
      if (hex) commitPatch({ customAccent: hex });
    });

    customSlot.appendChild(controls.customAccentBtn);
    customSlot.appendChild(controls.customAccentInput);
    controls.buttonsByKey.accent.__custom__ = controls.customAccentBtn;
    entries.push({ item: { id: '__custom__', label: '自定义' }, btn: controls.customAccentBtn });
    list.appendChild(customSlot);
    list.addEventListener('mouseleave', restoreAccentName);
    bindRadiogroupNav(list, entries, selectAccent);

    wrap.appendChild(controls.accentNameEl);
    wrap.appendChild(controls.accentClearBtn);
    wrap.appendChild(list);
    row.appendChild(wrap);
    block.appendChild(row);

    const hexRow = el('div', 'accent-hex-row');
    hexRow.appendChild(el('span', 'accent-hex-label', '自定义色值'));
    const hexControls = el('div', 'accent-hex-controls');

    controls.customHexTextInput = el('input', 'hex-input');
    controls.customHexTextInput.type = 'text';
    controls.customHexTextInput.maxLength = 7;
    controls.customHexTextInput.placeholder = '#RRGGBB';
    controls.customHexTextInput.spellcheck = false;
    controls.customHexTextInput.setAttribute('aria-label', '输入自定义 #RRGGBB 颜色');

    controls.customHexTextInput.addEventListener('input', () => {
      const raw = controls.customHexTextInput.value.trim();
      if (!raw) {
        controls.customHexTextInput.classList.remove('is-invalid');
        return;
      }
      const hex = normalizeHex(raw);
      controls.customHexTextInput.classList.toggle('is-invalid', !hex);
      if (hex) {
        previewCustomHex(hex);
        if (controls.customAccentTimer) clearTimeout(controls.customAccentTimer);
        controls.customAccentTimer = setTimeout(() => {
          controls.customAccentTimer = 0;
          commitPatch({ customAccent: hex });
        }, 120);
      }
    });

    controls.customHexTextInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const raw = controls.customHexTextInput.value.trim();
      if (!raw) {
        clearCustomAccent();
        return;
      }
      const hex = normalizeHex(raw);
      if (hex) {
        controls.customHexTextInput.value = hex;
        controls.customHexTextInput.classList.remove('is-invalid');
        commitPatch({ customAccent: hex }, `已应用强调色 ${hex}`);
      } else {
        controls.customHexTextInput.classList.add('is-invalid');
        showFooterStatus('请输入有效 #RRGGBB 色值', 'err', 1800);
      }
    });

    controls.customHexClearBtn = el('button', 'hex-clear-btn is-hidden', '清除');
    controls.customHexClearBtn.type = 'button';
    controls.customHexClearBtn.setAttribute('aria-label', '清除自定义色值');
    controls.customHexClearBtn.addEventListener('click', clearCustomAccent);

    hexControls.appendChild(controls.customHexTextInput);
    hexControls.appendChild(controls.customHexClearBtn);
    hexRow.appendChild(hexControls);
    block.appendChild(hexRow);

    return block;
  }

  function buildAuraToneRow() {
    const block = el('div', 'card-row has-divider tone-block');
    const header = el('div', 'tone-header');
    const titleWrap = el('div', 'tone-title-wrap');
    titleWrap.appendChild(el('span', 'row-title', '色调'));
    titleWrap.appendChild(el('span', 'row-desc', '同时作用于底部微光与聊天波纹'));
    controls.auraToneNameEl = el('span', 'tone-active-name', '跟随');
    header.appendChild(titleWrap);
    header.appendChild(controls.auraToneNameEl);

    const dots = el('div', 'tone-dots');
    dots.setAttribute('aria-label', '色调');
    const entries = [];

    const restoreToneName = () => {
      if (controls.auraToneNameEl) {
        controls.auraToneNameEl.textContent = findLabel(AURA_TONES, state.config.auraTone || 'follow') || '跟随';
      }
    };

    const selectTone = (item) => {
      commitPatch({ auraTone: item.id });
    };

    AURA_TONES.forEach((item) => {
      const btn = el('button', 'swatch-dot');
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('data-tone-key', item.id);
      btn.setAttribute('aria-label', `色调 ${item.label}`);
      btn.title = item.label;
      btn.appendChild(el('span', 'swatch-pip'));

      btn.addEventListener('mouseenter', () => {
        if (controls.auraToneNameEl) controls.auraToneNameEl.textContent = item.label;
      });
      btn.addEventListener('mouseleave', restoreToneName);
      btn.addEventListener('focus', () => {
        if (controls.auraToneNameEl) controls.auraToneNameEl.textContent = item.label;
      });
      btn.addEventListener('blur', restoreToneName);
      btn.addEventListener('click', () => selectTone(item));

      controls.buttonsByKey.auraTone[item.id] = btn;
      entries.push({ item, btn });
      dots.appendChild(btn);
    });

    dots.addEventListener('mouseleave', restoreToneName);
    bindRadiogroupNav(dots, entries, selectTone);

    block.appendChild(header);
    block.appendChild(dots);
    return block;
  }

  function buildMascotRoster() {
    const block = el('div', 'mascot-block');
    const head = el('div', 'mascot-head');
    const labelWrap = el('div', 'mascot-label-wrap');
    labelWrap.appendChild(el('span', 'row-title', '编队模式'));
    controls.mascotBadgeEl = el('span', 'mascot-badge is-hidden');
    labelWrap.appendChild(controls.mascotBadgeEl);
    head.appendChild(labelWrap);
    block.appendChild(head);

    const presetGrid = el('div', 'mascot-preset-grid');
    presetGrid.setAttribute('aria-label', '桌宠编队预设');
    const entries = [];

    const selectMascotPreset = (item) => {
      commitPatch({ mascot: item.id });
    };

    MASCOTS.forEach((item) => {
      const btn = el('button', 'mascot-preset-btn', item.label);
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('aria-label', `编队模式 ${item.label}`);
      if (item.hint) btn.title = item.hint;
      btn.addEventListener('click', () => selectMascotPreset(item));
      controls.buttonsByKey.mascot[item.id] = btn;
      entries.push({ item, btn });
      presetGrid.appendChild(btn);
    });
    bindRadiogroupNav(presetGrid, entries, selectMascotPreset);
    block.appendChild(presetGrid);

    const builderHead = el('div', 'mascot-builder-label');
    builderHead.appendChild(el('span', '', '自定义编队（4 槽位角色 + 迷你伙伴）'));
    controls.mascotCodeEl = el('span', 'mascot-code-echo', 'quad-minis');
    builderHead.appendChild(controls.mascotCodeEl);
    block.appendChild(builderHead);

    const rolesRow = el('div', 'mascot-roles');
    rolesRow.setAttribute('aria-label', '自定义桌宠编队构建器');
    MASCOT_ROLES.forEach((role) => {
      const btn = el('button', 'role-chip');
      btn.type = 'button';
      btn.setAttribute('data-role', role.id);
      btn.setAttribute('aria-label', role.hint || role.label);
      btn.title = role.hint || role.label;
      btn.setAttribute('aria-pressed', 'false');
      btn.appendChild(el('span', 'role-dot'));
      btn.appendChild(el('span', '', role.label));
      btn.addEventListener('click', () => {
        const st = parseMascot(state.config.mascot);
        const prop = role.id === 'm' ? 'minis' : role.id;
        st.gemini = false;
        st[prop] = !st[prop];
        commitPatch({ mascot: encodeMascot(st) });
      });
      controls.mascotRoleButtons[role.id] = btn;
      rolesRow.appendChild(btn);
    });

    block.appendChild(rolesRow);
    return block;
  }

  function buildHabitatGrid() {
    const block = el('div', 'habitat-block');
    const head = el('div', 'row');
    head.appendChild(el('span', 'row-title', '栖息地摆件'));
    controls.habitatNameEl = el('span', 'tone-active-name', '自动');
    head.appendChild(controls.habitatNameEl);
    block.appendChild(head);

    const grid = el('div', 'habitat-grid');
    grid.setAttribute('aria-label', '栖息地摆件');
    const entries = [];

    const selectHabitat = (item) => {
      commitPatch({ mascotHabitat: item.id });
    };

    MASCOT_HABITATS.forEach((item) => {
      const btn = el('button', 'habitat-chip', item.label);
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.setAttribute('aria-label', `栖息地摆件 ${item.label}`);
      btn.addEventListener('click', () => selectHabitat(item));
      controls.buttonsByKey.mascotHabitat[item.id] = btn;
      entries.push({ item, btn });
      grid.appendChild(btn);
    });

    bindRadiogroupNav(grid, entries, selectHabitat);
    block.appendChild(grid);
    return block;
  }

  function buildMascotActions() {
    const block = el('div', 'card-row has-divider action-block');
    const head = el('div', 'row');
    head.appendChild(el('span', 'row-title', '逗宠互动'));
    controls.mascotActionHintEl = el('span', 'row-desc', '点击触发实时动作');
    head.appendChild(controls.mascotActionHintEl);
    block.appendChild(head);

    const grid = el('div', 'action-grid');
    grid.setAttribute('aria-label', '逗宠互动');
    MASCOT_ACTIONS.forEach((act) => {
      const btn = el('button', 'action-chip', act.label);
      btn.type = 'button';
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          const res = await postApi('/api/mascot-action', { action: act.id });
          if (res.preview) {
            if (controls.mascotActionHintEl) controls.mascotActionHintEl.textContent = `${act.feedback}（预览模式）`;
            showFooterStatus(`${act.feedback}（预览）`, 'ok', 1600);
          } else if (res.ok && res.triggered > 0) {
            const msg = `${act.feedback}（${res.triggered} 窗口）`;
            if (controls.mascotActionHintEl) controls.mascotActionHintEl.textContent = msg;
            showFooterStatus(msg, 'ok', 1600);
          } else {
            const reasonMsg = res.reason === 'no-connected-targets' || !state.runtime?.connected
              ? '未连接页面，动作未触达'
              : `未触发（${res.reason || '无响应窗口'}）`;
            if (controls.mascotActionHintEl) controls.mascotActionHintEl.textContent = reasonMsg;
            showFooterStatus(reasonMsg, 'warn', 2000);
          }
        } catch (err) {
          const msg = err?.message || '动作执行失败';
          if (controls.mascotActionHintEl) controls.mascotActionHintEl.textContent = msg;
          showFooterStatus(msg, 'err', 2000);
        } finally {
          btn.disabled = encodeMascot(parseMascot(state.config.mascot)) === 'off';
        }
      });
      controls.mascotActionButtons[act.id] = btn;
      grid.appendChild(btn);
    });
    block.appendChild(grid);
    return block;
  }

  function handleWallpaperFile(file) {
    if (!file || state.wallpaperBusy) return;
    if (file.type && !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
      showFooterStatus('仅支持 PNG / JPG / WebP / GIF 图片', 'err', 2200);
      return;
    }
    const paletteApi = window.__agyGuisePalette;
    if (!paletteApi || typeof paletteApi.compressImageFile !== 'function') {
      showFooterStatus('取色模块未就绪', 'err', 2200);
      return;
    }
    state.wallpaperBusy = true;
    syncWallpaperPreview(state.config);
    showFooterStatus('正在处理壁纸...', 'ok', 3000);

    paletteApi.compressImageFile(file, { maxEdge: 1920, quality: 0.86 }, async (err, result) => {
      if (err || !result || !result.dataUrl) {
        state.wallpaperBusy = false;
        syncWallpaperPreview(state.config);
        showFooterStatus(err?.message || '图片处理失败', 'err', 2400);
        return;
      }
      try {
        const patch = {
          bgMode: 'wallpaper',
          bgPalette: result.palette || null,
          bgAutoPalette: isSwitchChecked('bgAutoPalette', state.config),
        };
        const res = await postApi('/api/wallpaper', {
          dataUrl: result.dataUrl,
          patch,
        });
        if (res && res.wallpaper) {
          state.wallpaperId = res.wallpaper.id || '';
          state.wallpaperMime = res.wallpaper.mime || '';
          state.wallpaperDataUrl = result.dataUrl;
        }
        if (res && res.config) {
          state.config = res.config;
        } else {
          state.config = { ...state.config, ...patch, bgWallpaperId: state.wallpaperId };
        }
        syncControls(state.config);
        showFooterStatus('已应用壁纸并提取配色', 'ok', 1800);
      } catch (uploadErr) {
        showFooterStatus(uploadErr?.message || '上传壁纸失败', 'err', 2400);
      } finally {
        state.wallpaperBusy = false;
        syncWallpaperPreview(state.config);
      }
    });
  }

  async function handleClearWallpaper() {
    if (state.wallpaperBusy) return;
    state.wallpaperBusy = true;
    syncWallpaperPreview(state.config);
    try {
      const patch = {
        bgMode: 'none',
        bgPalette: null,
        bgWallpaperId: '',
      };
      const res = await postApi('/api/wallpaper', {
        clear: true,
        patch,
      });
      state.wallpaperId = '';
      state.wallpaperDataUrl = '';
      state.wallpaperMime = '';
      if (res && res.config) {
        state.config = res.config;
      } else {
        state.config = { ...state.config, ...patch };
      }
      syncControls(state.config);
      showFooterStatus('已清除壁纸', 'ok', 1600);
    } catch (err) {
      showFooterStatus(err?.message || '清除壁纸失败', 'err', 2200);
    } finally {
      state.wallpaperBusy = false;
      syncWallpaperPreview(state.config);
    }
  }

  function buildBackgroundGroup() {
    const grpBg = buildGroup('主题背景与壁纸');

    const modeRow = el('div', 'bg-mode-row');
    modeRow.appendChild(el('span', 'row-title', '背景模式'));
    modeRow.appendChild(buildSegmentedControl('bgMode', '背景模式', BG_MODES, true, false));
    grpBg.card.appendChild(wrapCardRow(modeRow, false));

    const wpSubBox = el('div', 'aura-sub-box');
    const wpIndent = el('div', 'sub-indent');
    const wpBlock = el('div', 'wp-block');

    const dropZone = el('div', 'wp-dropzone');
    dropZone.setAttribute('role', 'button');
    dropZone.tabIndex = 0;
    dropZone.setAttribute('aria-label', '选择或拖拽壁纸图片');

    const previewImg = el('img', 'wp-preview-img is-hidden');
    previewImg.alt = '当前壁纸预览';
    const emptyEl = el('div', 'wp-empty');
    emptyEl.appendChild(el('span', 'wp-empty-title', '点击或拖拽本地图片到此处'));
    emptyEl.appendChild(el('span', 'wp-empty-sub', '支持 PNG / JPG / WebP / GIF'));
    dropZone.appendChild(previewImg);
    dropZone.appendChild(emptyEl);

    const fileInput = el('input', 'hidden-file-input');
    fileInput.type = 'file';
    fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif';

    const openPicker = () => {
      if (!state.wallpaperBusy) fileInput.click();
    };
    dropZone.addEventListener('click', openPicker);
    dropZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPicker();
      }
    });
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('is-dragover');
    });
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('is-dragover');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleWallpaperFile(file);
    });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) handleWallpaperFile(file);
      fileInput.value = '';
    });

    const actionsRow = el('div', 'wp-actions');
    const btnGroup = el('div', 'wp-btn-group');
    const pickBtn = el('button', 'mini-btn mini-btn-primary', '选择图片');
    pickBtn.type = 'button';
    pickBtn.addEventListener('click', openPicker);
    const clearBtn = el('button', 'mini-btn', '清除壁纸');
    clearBtn.type = 'button';
    clearBtn.disabled = true;
    clearBtn.addEventListener('click', () => {
      void handleClearWallpaper();
    });
    btnGroup.appendChild(pickBtn);
    btnGroup.appendChild(clearBtn);
    const metaEl = el('span', 'wp-meta', '');
    actionsRow.appendChild(btnGroup);
    actionsRow.appendChild(metaEl);

    const paletteRow = el('div', 'palette-preview-row is-hidden');
    const paletteSwatchesEl = el('div', 'palette-swatches');
    paletteSwatchesEl.setAttribute('aria-label', '提取的壁纸色卡');
    const paletteBadgeEl = el('span', 'palette-mode-badge', '');
    paletteRow.appendChild(paletteSwatchesEl);
    paletteRow.appendChild(paletteBadgeEl);

    controls.wallpaperDropZone = dropZone;
    controls.wallpaperPreviewImg = previewImg;
    controls.wallpaperEmptyEl = emptyEl;
    controls.wallpaperFileInput = fileInput;
    controls.wallpaperPickBtn = pickBtn;
    controls.wallpaperClearBtn = clearBtn;
    controls.wallpaperMetaEl = metaEl;
    controls.bgPaletteRow = paletteRow;
    controls.bgPaletteSwatchesEl = paletteSwatchesEl;
    controls.bgPaletteBadgeEl = paletteBadgeEl;

    wpBlock.appendChild(dropZone);
    wpBlock.appendChild(fileInput);
    wpBlock.appendChild(actionsRow);
    wpBlock.appendChild(paletteRow);
    wpIndent.appendChild(wpBlock);
    wpIndent.appendChild(buildToggle('自动适配图片配色', '根据壁纸色调动态调整界面主色与明暗层次', 'bgAutoPalette', true));

    const toneBlock = buildCollapseBlock(buildSegmentedRow('明暗基调', 'bgTone', BG_TONES, { stackOnNarrow: true }));
    controls.bgToneWrap = toneBlock.wrap;
    controls.bgToneWrap.classList.add('sub-collapse-row');
    controls.bgToneInner = toneBlock.inner;
    wpIndent.appendChild(controls.bgToneWrap);

    const tintBlock = buildCollapseBlock(buildSlider('配色融合强度', 'bgTintStrength', 0, 100, 75, '%'));
    controls.bgTintStrengthWrap = tintBlock.wrap;
    controls.bgTintStrengthWrap.classList.add('sub-collapse-row');
    controls.bgTintStrengthInner = tintBlock.inner;
    wpIndent.appendChild(controls.bgTintStrengthWrap);

    wpSubBox.appendChild(wpIndent);
    const wpCollapse = buildCollapseBlock(wpSubBox);
    controls.bgWallpaperWrap = wpCollapse.wrap;
    controls.bgWallpaperInner = wpCollapse.inner;
    grpBg.card.appendChild(controls.bgWallpaperWrap);

    const commonWrap = wrapCardRow(el('div', 'aura-sub-box'), true);
    const commonInnerBox = commonWrap.firstChild;
    commonInnerBox.style.padding = '4px 0';
    commonInnerBox.appendChild(buildSlider('背景透出度', 'bgOpacity', 10, 95, 55, '%'));
    const blurBlock = buildCollapseBlock(buildSlider('背景模糊', 'bgBlur', 0, 24, 4, 'px'));
    controls.bgBlurWrap = blurBlock.wrap;
    controls.bgBlurInner = blurBlock.inner;
    commonInnerBox.appendChild(controls.bgBlurWrap);
    const commonBlock = buildCollapseBlock(commonWrap);
    controls.bgCommonWrap = commonBlock.wrap;
    controls.bgCommonInner = commonBlock.inner;
    grpBg.card.appendChild(controls.bgCommonWrap);

    return grpBg;
  }

  function bindEngineBar() {
    if (!dom.engineSeg) return;
    const entries = [];

    const selectEngine = (item) => {
      if ((state.config.engineMode || 'guise') === item.id) return;
      void commitPatch({ engineMode: item.id }, `已切换至 ${item.label}`);
      if (item.id === 'ad-astra') {
        void fetchAdAstraStatus();
      }
    };

    ENGINE_MODES.forEach((item) => {
      const btn = dom.engineButtons[item.id];
      if (!btn) return;
      btn.title = item.desc;
      btn.addEventListener('click', () => selectEngine(item));
      controls.buttonsByKey.engineMode[item.id] = btn;
      entries.push({ item, btn });
    });

    if (entries.length > 0) {
      bindRadiogroupNav(dom.engineSeg, entries, selectEngine);
    }

    if (dom.adAstraRetryBtn) {
      dom.adAstraRetryBtn.addEventListener('click', () => {
        void fetchAdAstraStatus();
      });
    }
    if (dom.adAstraBackGuiseBtn) {
      dom.adAstraBackGuiseBtn.addEventListener('click', () => {
        void commitPatch({ engineMode: 'guise' }, '已切换至 AGY Guise');
      });
    }
  }

  function buildAppearanceTab() {
    const pane = dom.tabPanels.appearance;
    pane.replaceChildren();

    const grpPreset = buildGroup('快捷预设');
    grpPreset.card.appendChild(buildPresetGrid());
    pane.appendChild(grpPreset.group);

    const grpShowcase = buildGroup('AgyTheme 示例主题');
    grpShowcase.card.appendChild(buildShowcaseGrid());
    pane.appendChild(grpShowcase.group);

    const grpColor = buildGroup('主题与色彩');
    grpColor.card.appendChild(buildThemeCards());
    grpColor.card.appendChild(wrapCardRow(buildAccentRow(), true));
    grpColor.card.appendChild(wrapCardRow(buildSegmentedRow('圆角', 'corners', CORNERS, { cornerIcons: true, stackOnNarrow: true }), true));
    grpColor.card.appendChild(wrapCardRow(buildSegmentedRow('气泡风格', 'bubbleStyle', BUBBLE_STYLES, { stackOnNarrow: true }), true));
    pane.appendChild(grpColor.group);

    pane.appendChild(buildBackgroundGroup().group);

    const grpRead = buildGroup('排版与材质');
    grpRead.card.appendChild(wrapCardRow(buildSegmentedRow('字体', 'fontFamily', FONT_FAMILIES, { stackOnNarrow: true }), false));
    grpRead.card.appendChild(wrapCardRow(buildSlider('正文字号缩放', 'chatFontScale', 90, 120, 100), true));
    grpRead.card.appendChild(wrapCardRow(buildSegmentedRow('阅读宽度', 'readingWidth', READING_WIDTHS, { stackOnNarrow: true }), true));
    grpRead.card.appendChild(wrapCardRow(buildSegmentedRow('材质模糊', 'surfaceBlur', SURFACE_BLURS, { stackOnNarrow: true }), true));
    grpRead.card.appendChild(wrapCardRow(buildToggle('棱镜描边', '鼠标靠近卡片时边缘追光', 'prismRim', true), true));
    pane.appendChild(grpRead.group);
  }

  function buildAtmosphereTab() {
    const pane = dom.tabPanels.atmosphere;
    pane.replaceChildren();

    const grpAura = buildGroup('微光与波纹');
    grpAura.card.appendChild(wrapCardRow(buildToggle('底部微光', '输入框下方的呼吸光晕', 'bottomAura', true), false));

    const auraSubBox = el('div', 'aura-sub-box');
    const auraIndent = el('div', 'sub-indent');
    auraIndent.appendChild(buildSlider('亮度', 'auraBrightness', 0, 100, 65));
    auraIndent.appendChild(buildSlider('高度', 'auraHeight', 16, 48, 32));
    auraIndent.appendChild(buildSegmentedRow('范围', 'auraScope', AURA_SCOPES, { stackOnNarrow: true }));
    auraIndent.appendChild(buildSegmentedRow('速度', 'auraSpeed', AURA_SPEEDS, { stackOnNarrow: true }));
    auraSubBox.appendChild(auraIndent);
    const auraBlock = buildCollapseBlock(auraSubBox);
    controls.auraSubWrap = auraBlock.wrap;
    controls.auraSubInner = auraBlock.inner;
    grpAura.card.appendChild(controls.auraSubWrap);

    grpAura.card.appendChild(wrapCardRow(buildSegmentedRow('聊天波纹', 'chatRipple', CHAT_RIPPLES, { stackOnNarrow: true }), true));

    const rippleSubBox = el('div', 'aura-sub-box');
    const rippleIndent = el('div', 'sub-indent');
    rippleIndent.appendChild(buildSegmentedRow('样式', 'rippleStyle', RIPPLE_STYLES, { stackOnNarrow: true }));

    const rippleCharsetBlock = buildCollapseBlock(buildSegmentedRow('字符集', 'rippleCharset', RIPPLE_CHARSETS, { stackOnNarrow: true }));
    controls.rippleCharsetWrap = rippleCharsetBlock.wrap;
    controls.rippleCharsetWrap.classList.add('sub-collapse-row');
    controls.rippleCharsetInner = rippleCharsetBlock.inner;
    rippleIndent.appendChild(controls.rippleCharsetWrap);

    rippleIndent.appendChild(buildSegmentedRow('范围', 'rippleScope', RIPPLE_SCOPES, { stackOnNarrow: true }));
    rippleIndent.appendChild(buildSegmentedRow('密度', 'rippleDensity', RIPPLE_DENSITIES, { stackOnNarrow: true }));
    rippleIndent.appendChild(buildSegmentedRow('速度', 'rippleSpeed', RIPPLE_SPEEDS, { stackOnNarrow: true }));
    rippleIndent.appendChild(buildToggle('鼠标波纹', '鼠标划过或点击时触发波纹与推散', 'ripplePointer', true));

    const rippleInteractiveOnlyBlock = buildCollapseBlock(buildToggle('仅在互动区', '平时静默，光标经过互动区域时点亮', 'rippleInteractiveOnly', false));
    controls.rippleInteractiveOnlyWrap = rippleInteractiveOnlyBlock.wrap;
    controls.rippleInteractiveOnlyWrap.classList.add('sub-collapse-row');
    controls.rippleInteractiveOnlyInner = rippleInteractiveOnlyBlock.inner;
    rippleIndent.appendChild(controls.rippleInteractiveOnlyWrap);

    rippleSubBox.appendChild(rippleIndent);
    const rippleBlock = buildCollapseBlock(rippleSubBox);
    controls.rippleSubWrap = rippleBlock.wrap;
    controls.rippleSubInner = rippleBlock.inner;
    grpAura.card.appendChild(controls.rippleSubWrap);

    const toneBlock = buildCollapseBlock(buildAuraToneRow());
    controls.auraToneWrap = toneBlock.wrap;
    controls.auraToneInner = toneBlock.inner;
    grpAura.card.appendChild(controls.auraToneWrap);
    pane.appendChild(grpAura.group);

    const grpFx = buildGroup('动效与状态栏');
    grpFx.card.appendChild(wrapCardRow(buildToggle('流动羽化', '流式回复文字逐字淡入', 'streamFeather', true), false));
    grpFx.card.appendChild(wrapCardRow(buildToggle('Pulse 状态栏换肤', '让 antigravity-pulse 状态条跟随当前主题', 'pulseSkin', true), true));

    const pulseSubBox = el('div', 'aura-sub-box');
    const pulseIndent = el('div', 'sub-indent');
    pulseIndent.appendChild(buildToggle('Pulse 紧凑模式', '缩减状态栏内边距与信息密度', 'pulseCompact', false));
    pulseSubBox.appendChild(pulseIndent);
    const pulseBlock = buildCollapseBlock(pulseSubBox);
    controls.pulseSubWrap = pulseBlock.wrap;
    controls.pulseSubInner = pulseBlock.inner;
    grpFx.card.appendChild(controls.pulseSubWrap);

    grpFx.card.appendChild(wrapCardRow(buildSegmentedRow('减弱动态', 'reducedMotion', REDUCED_MOTIONS, { stackOnNarrow: true }), true));
    pane.appendChild(grpFx.group);
  }

  function buildMascotTab() {
    const pane = dom.tabPanels.mascot;
    pane.replaceChildren();

    const grpRoster = buildGroup('角色编队');
    grpRoster.card.appendChild(buildMascotRoster());
    pane.appendChild(grpRoster.group);

    const grpHabitat = buildGroup('栖息地与互动');
    grpHabitat.card.appendChild(buildHabitatGrid());
    grpHabitat.card.appendChild(buildMascotActions());
    pane.appendChild(grpHabitat.group);
  }

  function setActiveTab(tabId, moveFocus) {
    state.activeTab = TABS.some((t) => t.id === tabId) ? tabId : 'appearance';
    TABS.forEach((t) => {
      const active = t.id === state.activeTab;
      const btn = dom.tabButtons[t.id];
      const pane = dom.tabPanels[t.id];
      if (btn) {
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.tabIndex = active ? 0 : -1;
        if (active && moveFocus) {
          try {
            btn.focus({ preventScroll: true });
          } catch {
            btn.focus();
          }
        }
      }
      if (pane) {
        pane.classList.toggle('is-hidden', !active);
        pane.setAttribute('aria-hidden', active ? 'false' : 'true');
      }
    });
    if (dom.panelBody) dom.panelBody.scrollTop = 0;
  }

  function setResetIdle() {
    if (state.resetTimer) {
      clearTimeout(state.resetTimer);
      state.resetTimer = 0;
    }
    state.resetStage = 'idle';
    if (dom.resetBtn) {
      dom.resetBtn.textContent = '恢复默认';
      dom.resetBtn.classList.remove('is-confirm');
    }
  }

  function setExportOpen(open) {
    state.exportOpen = Boolean(open);
    if (state.exportOpen && state.importOpen) setImportOpen(false);
    setCollapseState(dom.exportBar, dom.exportBarInner, state.exportOpen);
    if (dom.exportBtn) {
      dom.exportBtn.classList.toggle('is-active', state.exportOpen);
      dom.exportBtn.setAttribute('aria-expanded', state.exportOpen ? 'true' : 'false');
    }
    if (state.exportOpen && dom.exportTextarea) {
      dom.exportTextarea.value = JSON.stringify(state.config, null, 2);
    }
  }

  function setImportOpen(open) {
    state.importOpen = Boolean(open);
    if (state.importOpen && state.exportOpen) setExportOpen(false);
    setCollapseState(dom.importBar, dom.importBarInner, state.importOpen);
    if (dom.importBtn) {
      dom.importBtn.classList.toggle('is-active', state.importOpen);
      dom.importBtn.setAttribute('aria-expanded', state.importOpen ? 'true' : 'false');
    }
    if (state.importOpen && dom.importTextarea) {
      setTimeout(() => {
        if (state.importOpen && dom.importTextarea) {
          try {
            dom.importTextarea.focus({ preventScroll: true });
          } catch {
            dom.importTextarea.focus();
          }
        }
      }, 40);
    }
  }

  function selectExportTextForManualCopy() {
    if (!dom.exportTextarea) return;
    dom.exportTextarea.focus();
    dom.exportTextarea.select();
    dom.exportTextarea.setSelectionRange(0, dom.exportTextarea.value.length);
  }

  async function handleCopyExport() {
    const json = JSON.stringify(state.config, null, 2);
    if (dom.exportTextarea) dom.exportTextarea.value = json;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(json);
        showFooterStatus('已复制配置 JSON', 'ok', 1800);
        return;
      } catch {
        // Fallback for sandboxed iframes blocking clipboard-write
      }
    }
    selectExportTextForManualCopy();
    showFooterStatus('剪贴板受限，已选中文本请手动复制', 'warn', 2800);
  }

  function handleDownloadExport() {
    try {
      const json = JSON.stringify(state.config, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'agy-guise-config.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showFooterStatus('已下载配置文件', 'ok', 1800);
    } catch {
      showFooterStatus('下载失败，请使用文本框复制', 'err', 2200);
    }
  }

  async function applyImportText(rawText) {
    const text = typeof rawText === 'string' ? rawText.trim() : '';
    if (!text) {
      showFooterStatus('请先输入或选择 JSON 配置', 'err', 1800);
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      showFooterStatus('JSON 格式无效', 'err', 2200);
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      showFooterStatus('配置必须为 JSON 对象', 'err', 2200);
      return;
    }
    try {
      const res = await postApi('/api/import', { config: parsed });
      if (res && res.config) {
        state.config = res.config;
        syncControls(state.config);
      }
      if (dom.importTextarea) dom.importTextarea.value = '';
      setImportOpen(false);
      showFooterStatus('已导入并应用配置', 'ok', 1800);
    } catch (err) {
      showFooterStatus(err?.message || '导入失败', 'err', 2200);
    }
  }

  function bindChromeEvents() {
    TABS.forEach((tab) => {
      const btn = dom.tabButtons[tab.id];
      if (btn) {
        btn.addEventListener('click', () => setActiveTab(tab.id, false));
      }
    });

    if (dom.tabList) {
      dom.tabList.addEventListener('keydown', (e) => {
        const idx = TABS.findIndex((t) => dom.tabButtons[t.id] === e.target);
        if (idx === -1) return;
        let nextIdx = -1;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = TABS.length - 1;
        if (nextIdx === -1) return;
        e.preventDefault();
        setActiveTab(TABS[nextIdx].id, true);
      });
    }

    if (dom.resetBtn) {
      dom.resetBtn.addEventListener('click', async () => {
        if (state.resetStage === 'idle') {
          state.resetStage = 'confirm';
          dom.resetBtn.textContent = '确认重置？';
          dom.resetBtn.classList.add('is-confirm');
          if (state.resetTimer) clearTimeout(state.resetTimer);
          state.resetTimer = setTimeout(setResetIdle, 3000);
          return;
        }
        setResetIdle();
        Object.keys(controls.sliderTimers).forEach((k) => {
          if (controls.sliderTimers[k]) {
            clearTimeout(controls.sliderTimers[k]);
            controls.sliderTimers[k] = 0;
          }
        });
        try {
          const res = await postApi('/api/reset', {});
          if (res && res.config) {
            state.config = res.config;
            syncControls(state.config);
          }
          showFooterStatus('已恢复默认配置', 'ok', 1800);
        } catch (err) {
          showFooterStatus(err?.message || '重置失败', 'err', 2200);
        }
      });
    }

    if (dom.exportBtn) {
      dom.exportBtn.addEventListener('click', () => setExportOpen(!state.exportOpen));
    }
    if (dom.exportCloseBtn) {
      dom.exportCloseBtn.addEventListener('click', () => setExportOpen(false));
    }
    if (dom.exportCopyBtn) {
      dom.exportCopyBtn.addEventListener('click', handleCopyExport);
    }
    if (dom.exportDownloadBtn) {
      dom.exportDownloadBtn.addEventListener('click', handleDownloadExport);
    }

    if (dom.importBtn) {
      dom.importBtn.addEventListener('click', () => setImportOpen(!state.importOpen));
    }
    if (dom.importCloseBtn) {
      dom.importCloseBtn.addEventListener('click', () => setImportOpen(false));
    }
    if (dom.importFileBtn && dom.importFileInput) {
      dom.importFileBtn.addEventListener('click', () => dom.importFileInput.click());
      dom.importFileInput.addEventListener('change', () => {
        const file = dom.importFileInput.files && dom.importFileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const content = String(reader.result || '');
          if (dom.importTextarea) dom.importTextarea.value = content;
          applyImportText(content);
        };
        reader.onerror = () => {
          showFooterStatus('读取文件失败', 'err', 2000);
        };
        reader.readAsText(file);
        dom.importFileInput.value = '';
      });
    }
    if (dom.importApplyBtn) {
      dom.importApplyBtn.addEventListener('click', () => {
        applyImportText(dom.importTextarea ? dom.importTextarea.value : '');
      });
    }

    async function triggerManualUpdateCheck() {
      if (state.preview) {
        showFooterStatus('预览模式不支持检查更新', 'warn', 2600);
        return;
      }
      if (state.updateChecking || state.update?.status === 'updating' || state.update?.status === 'restarting') {
        return;
      }
      state.updateChecking = true;
      state.updateDismissedTag = '';
      state.updateAttempted = false;
      state.restartTimedOut = false;
      if (dom.checkUpdateBtn) {
        dom.checkUpdateBtn.disabled = true;
        dom.checkUpdateBtn.textContent = '检查中...';
      }
      showFooterStatus('正在检查更新...', 'ok', 10000);
      try {
        const res = await postApi('/api/update/check', {});
        if (res && res.update) {
          state.update = res.update;
        }
        syncUpdateUI();
        if (res?.update?.hasUpdate) {
          showFooterStatus(`发现新版本 v${res.update.latestVersion}`, 'ok', 3500);
        } else if (res?.update?.status === 'error') {
          showFooterStatus(`检查更新失败：${res.update.error || '网络异常'}`, 'err', 4000);
        } else {
          showFooterStatus(`已是最新版本 v${state.version}`, 'ok', 2800);
        }
      } catch (err) {
        showFooterStatus(`检查更新失败：${err?.message || '网络异常'}`, 'err', 4000);
      } finally {
        state.updateChecking = false;
        if (dom.checkUpdateBtn) {
          dom.checkUpdateBtn.disabled = false;
          dom.checkUpdateBtn.textContent = '检查更新';
        }
      }
    }

    if (dom.version) {
      dom.version.addEventListener('click', triggerManualUpdateCheck);
    }
    if (dom.checkUpdateBtn) {
      dom.checkUpdateBtn.addEventListener('click', triggerManualUpdateCheck);
    }

    if (dom.updateApplyBtn) {
      dom.updateApplyBtn.addEventListener('click', async () => {
        if (state.preview) {
          showFooterStatus('预览模式不支持一键更新', 'warn', 2600);
          return;
        }
        if (state.update?.status === 'updating' || state.update?.status === 'restarting') {
          return;
        }
        const previousVersion = state.version;
        state.updateAttempted = true;
        state.restartTimedOut = false;
        state.updateDismissedTag = '';
        state.update = {
          ...(state.update || {}),
          status: 'updating',
          error: '',
        };
        syncUpdateUI();
        try {
          const res = await postApi('/api/update/apply', {});
          if (res && res.update) {
            state.update = res.update;
          }
          if (res && (res.ok || res.update?.status === 'restarting')) {
            if (!res.update) {
              state.update = { ...(state.update || {}), status: 'restarting' };
            }
            syncUpdateUI();
            waitForRestartReload(previousVersion);
          } else {
            const msg = res?.error || res?.update?.error || '请重试';
            state.update = {
              ...(state.update || {}),
              status: 'error',
              error: msg,
            };
            syncUpdateUI();
            showFooterStatus(`更新失败：${msg}`, 'err', 4500);
          }
        } catch (err) {
          const msg = err?.data?.error || err?.data?.update?.error || err?.message || '请重试';
          if (err?.data?.update) {
            state.update = err.data.update;
          } else {
            state.update = {
              ...(state.update || {}),
              status: 'error',
              error: msg,
            };
          }
          syncUpdateUI();
          showFooterStatus(`更新失败：${msg}`, 'err', 4500);
        }
      });
    }

    if (dom.updateDismissBtn) {
      dom.updateDismissBtn.addEventListener('click', () => {
        state.updateDismissedTag = state.update?.tag || 'dismissed';
        state.updateAttempted = false;
        state.restartTimedOut = false;
        if (dom.updateBar) {
          dom.updateBar.classList.add('is-hidden');
          dom.updateBar.classList.remove('is-error');
        }
      });
    }
  }

  async function init() {
    bindEngineBar();
    buildAppearanceTab();
    buildAtmosphereTab();
    buildMascotTab();
    bindChromeEvents();
    setActiveTab('appearance', false);
    setExportOpen(false);
    setImportOpen(false);

    try {
      await fetchState(true);
    } catch (err) {
      showFooterStatus(err?.message || '初始化加载失败', 'err', 3000);
    }

    setInterval(() => {
      if (document.hidden) return;
      const shouldSyncConfig = !state.isDraggingSlider && state.pendingRequests === 0;
      fetchState(shouldSyncConfig).catch(() => {});
    }, 5000);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        const shouldSyncConfig = !state.isDraggingSlider && state.pendingRequests === 0;
        fetchState(shouldSyncConfig).catch(() => {});
      }
    });
  }

  init();
})();
