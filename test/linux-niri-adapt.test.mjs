import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildInjectionBundle, detectWindowManager } from '../src/daemon/builder.mjs';
import { DEFAULT_CONFIG } from '../src/config/store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

function createDrawerTestEnv({ winW = 1280, winH = 800 } = {}) {
  let nextTimerId = 1;
  const activeTimers = new Map();
  const windowListeners = new Map();
  const documentListeners = new Map();

  function getCaptureFlag(opts) {
    return typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
  }

  function addListener(map, type, fn, opts) {
    if (typeof fn !== 'function') return;
    const capture = getCaptureFlag(opts);
    const list = map.get(type) || [];
    if (!list.some((item) => item.fn === fn && item.capture === capture)) {
      list.push({ fn, capture });
      map.set(type, list);
    }
  }

  function removeListener(map, type, fn, opts) {
    const list = map.get(type);
    if (!list) return;
    const capture = getCaptureFlag(opts);
    const filtered = list.filter((item) => item.fn !== fn || item.capture !== capture);
    if (filtered.length === 0) {
      map.delete(type);
    } else {
      map.set(type, filtered);
    }
  }

  function createStyleObj() {
    const props = new Map();
    const raw = {
      setProperty(name, value, priority = '') {
        props.set(name, { value: String(value), priority: String(priority || '') });
        raw[name] = String(value);
      },
      getPropertyValue(name) {
        return props.has(name) ? props.get(name).value : (raw[name] || '');
      },
      getPropertyPriority(name) {
        return props.has(name) ? props.get(name).priority : '';
      },
      removeProperty(name) {
        props.delete(name);
        delete raw[name];
      },
    };
    return raw;
  }

  function matchesCompound(el, compound) {
    if (!el || el.nodeType !== 1 || !compound) return false;
    let rest = compound.trim();
    if (!rest) return false;

    const tagMatch = rest.match(/^[a-zA-Z][a-zA-Z0-9-]*/);
    if (tagMatch) {
      if (el.tagName !== tagMatch[0].toUpperCase()) return false;
      rest = rest.slice(tagMatch[0].length);
    }

    while (rest.length > 0) {
      if (rest[0] === '.') {
        const m = rest.match(/^\.([^\s.#\[:]+)/);
        if (!m || !el.className.split(/\s+/).filter(Boolean).includes(m[1])) return false;
        rest = rest.slice(m[0].length);
      } else if (rest[0] === '#') {
        const m = rest.match(/^#((?:\\.|[^\s.#\[:])+)/);
        if (!m) return false;
        const expectedId = m[1].replace(/\\(.)/g, '$1');
        if (el.id !== expectedId) return false;
        rest = rest.slice(m[0].length);
      } else if (rest[0] === '[') {
        const m = rest.match(/^\[([^=\]^]+)(\^=|=)?(?:"([^"]*)")?\]/);
        if (!m) return false;
        const attrName = m[1];
        const op = m[2];
        const attrVal = el.getAttribute(attrName);
        if (op === '^=') {
          if (typeof attrVal !== 'string' || !attrVal.startsWith(m[3] || '')) return false;
        } else if (op === '=') {
          if (attrVal !== (m[3] || '')) return false;
        } else if (!el.hasAttribute(attrName)) {
          return false;
        }
        rest = rest.slice(m[0].length);
      } else {
        return false;
      }
    }
    return true;
  }

  function matchesSelector(el, selector) {
    if (!el || el.nodeType !== 1) return false;
    const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      const chain = part.split(/\s*>\s*/).map((s) => s.trim()).filter(Boolean);
      if (chain.length === 0) continue;
      let cur = el;
      let matched = true;
      for (let i = chain.length - 1; i >= 0; i -= 1) {
        if (!cur || !matchesCompound(cur, chain[i])) {
          matched = false;
          break;
        }
        cur = cur.parentNode;
      }
      if (matched) return true;
    }
    return false;
  }

  function collectMatches(root, selector, out) {
    for (const child of root.childNodes) {
      if (matchesSelector(child, selector)) {
        out.push(child);
      }
      collectMatches(child, selector, out);
    }
  }

  function findById(root, id) {
    if (root.id === id) return root;
    for (const child of root.childNodes) {
      const hit = findById(child, id);
      if (hit) return hit;
    }
    return null;
  }

  function createElement(tagName) {
    const attrs = new Map();
    const children = [];
    const listeners = new Map();
    let shadowRoot = null;

    const el = {
      tagName: String(tagName).toUpperCase(),
      nodeType: 1,
      id: '',
      className: '',
      textContent: '',
      innerHTML: '',
      value: '',
      type: '',
      tabIndex: 0,
      disabled: false,
      title: '',
      parentNode: null,
      parentElement: null,
      style: createStyleObj(),
      get childNodes() {
        return children;
      },
      get firstChild() {
        return children[0] || null;
      },
      get shadowRoot() {
        return shadowRoot;
      },
      classList: {
        add(...tokens) {
          const set = new Set(el.className.split(/\s+/).filter(Boolean));
          for (const t of tokens) {
            if (t) set.add(t);
          }
          el.className = Array.from(set).join(' ');
        },
        remove(...tokens) {
          const set = new Set(el.className.split(/\s+/).filter(Boolean));
          for (const t of tokens) {
            set.delete(t);
          }
          el.className = Array.from(set).join(' ');
        },
        toggle(token, force) {
          const set = new Set(el.className.split(/\s+/).filter(Boolean));
          const has = set.has(token);
          const next = force === undefined ? !has : Boolean(force);
          if (next) set.add(token);
          else set.delete(token);
          el.className = Array.from(set).join(' ');
          return next;
        },
        contains(token) {
          return el.className.split(/\s+/).filter(Boolean).includes(token);
        },
      },
      setAttribute(name, value) {
        const strVal = String(value);
        attrs.set(name, strVal);
        if (name === 'id') el.id = strVal;
        if (name === 'class') el.className = strVal;
      },
      getAttribute(name) {
        if (name === 'id' && el.id) return el.id;
        if (name === 'class' && el.className) return el.className;
        return attrs.has(name) ? attrs.get(name) : null;
      },
      hasAttribute(name) {
        if (name === 'id' && el.id) return true;
        if (name === 'class' && el.className) return true;
        return attrs.has(name);
      },
      removeAttribute(name) {
        attrs.delete(name);
        if (name === 'id') el.id = '';
        if (name === 'class') el.className = '';
      },
      appendChild(child) {
        if (child.parentNode) child.parentNode.removeChild(child);
        children.push(child);
        child.parentNode = el;
        child.parentElement = el;
        return child;
      },
      removeChild(child) {
        const idx = children.indexOf(child);
        if (idx >= 0) {
          children.splice(idx, 1);
          child.parentNode = null;
          child.parentElement = null;
        }
        return child;
      },
      remove() {
        if (el.parentNode) el.parentNode.removeChild(el);
      },
      contains(target) {
        let cur = target;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      closest(selector) {
        let cur = el;
        while (cur) {
          if (matchesSelector(cur, selector)) return cur;
          cur = cur.parentNode;
        }
        return null;
      },
      querySelector(selector) {
        const found = [];
        collectMatches(el, selector, found);
        return found[0] || null;
      },
      querySelectorAll(selector) {
        const found = [];
        collectMatches(el, selector, found);
        return found;
      },
      attachShadow() {
        const shadowChildren = [];
        shadowRoot = {
          mode: 'open',
          activeElement: null,
          get childNodes() {
            return shadowChildren;
          },
          appendChild(child) {
            shadowChildren.push(child);
            child.parentNode = shadowRoot;
            return child;
          },
          querySelector(selector) {
            const found = [];
            collectMatches(shadowRoot, selector, found);
            return found[0] || null;
          },
          querySelectorAll(selector) {
            const found = [];
            collectMatches(shadowRoot, selector, found);
            return found;
          },
          contains(target) {
            let cur = target;
            while (cur) {
              if (cur === shadowRoot) return true;
              cur = cur.parentNode;
            }
            return false;
          },
        };
        return shadowRoot;
      },
      addEventListener(type, fn, opts) {
        addListener(listeners, type, fn, opts);
      },
      removeEventListener(type, fn, opts) {
        removeListener(listeners, type, fn, opts);
      },
      dispatchEvent(ev) {
        const list = listeners.get(ev.type) || [];
        for (const item of list.slice()) {
          item.fn({
            preventDefault() {},
            stopPropagation() {},
            target: el,
            ...ev,
          });
        }
      },
      click() {
        el.dispatchEvent({ type: 'click' });
      },
      focus() {
        document.activeElement = el;
        if (shadowRoot) shadowRoot.activeElement = el;
      },
    };
    return el;
  }

  const documentElement = createElement('html');
  const head = createElement('head');
  const body = createElement('body');
  documentElement.appendChild(head);
  documentElement.appendChild(body);

  const document = {
    documentElement,
    head,
    body,
    activeElement: null,
    createElement,
    getElementById(id) {
      return findById(documentElement, id);
    },
    querySelector(selector) {
      return documentElement.querySelector(selector);
    },
    querySelectorAll(selector) {
      return documentElement.querySelectorAll(selector);
    },
    addEventListener(type, fn, opts) {
      addListener(documentListeners, type, fn, opts);
    },
    removeEventListener(type, fn, opts) {
      removeListener(documentListeners, type, fn, opts);
    },
  };

  const windowObj = {
    innerWidth: winW,
    innerHeight: winH,
    addEventListener(type, fn, opts) {
      addListener(windowListeners, type, fn, opts);
    },
    removeEventListener(type, fn, opts) {
      removeListener(windowListeners, type, fn, opts);
    },
  };

  function mockSetTimeout(fn, delay = 0) {
    const id = nextTimerId;
    nextTimerId += 1;
    activeTimers.set(id, { fn, delay });
    return id;
  }

  function mockClearTimeout(id) {
    activeTimers.delete(id);
  }

  const __modules = {};
  const sandbox = {
    window: windowObj,
    document,
    setTimeout: mockSetTimeout,
    clearTimeout: mockClearTimeout,
    Math,
    Number,
    Object,
    Array,
    String,
    Boolean,
    JSON,
    __modules,
  };

  const drawerCode = readRepoFile('src/browser/settings-drawer.js');
  vm.runInNewContext(drawerCode, sandbox);

  function dispatchWindowKeyDown(eventInit) {
    const list = windowListeners.get('keydown') || [];
    let defaultPrevented = false;
    const ev = {
      key: '',
      code: '',
      altKey: false,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      preventDefault() {
        defaultPrevented = true;
      },
      ...eventInit,
    };
    for (const item of list.slice()) {
      item.fn(ev);
    }
    return defaultPrevented;
  }

  function dispatchWindowResize(nextW, nextH) {
    windowObj.innerWidth = nextW;
    windowObj.innerHeight = nextH;
    const list = windowListeners.get('resize') || [];
    for (const item of list.slice()) {
      item.fn({ type: 'resize' });
    }
  }

  function dispatchDocPointerDown(target) {
    const list = documentListeners.get('pointerdown') || [];
    const ev = {
      type: 'pointerdown',
      target,
      composedPath() {
        return target ? [target] : [];
      },
    };
    for (const item of list.slice()) {
      item.fn(ev);
    }
  }

  function getDrawerElements() {
    const host = document.getElementById('agy-guise-drawer-host');
    const shadow = host ? host.shadowRoot : null;
    return {
      host,
      shadow,
      trigger: shadow ? shadow.querySelector('.trigger') : null,
      panel: shadow ? shadow.querySelector('.panel') : null,
      styleText: shadow && shadow.querySelector('style') ? shadow.querySelector('style').textContent : '',
    };
  }

  return {
    document,
    body,
    window: windowObj,
    activeTimers,
    windowListeners,
    documentListeners,
    dispatchWindowKeyDown,
    dispatchWindowResize,
    dispatchDocPointerDown,
    getDrawerElements,
    createSettingsDrawer: __modules.createSettingsDrawer,
  };
}

describe('Cross-platform native Plugins entrypoint & trigger-free drawer', () => {
  it('declares native AUX_PANE web UI entrypoint in sidecars/daemon/sidecar.json', () => {
    const sidecar = JSON.parse(readRepoFile('sidecars/daemon/sidecar.json'));
    assert.equal(sidecar.has_web_ui, true);
    assert.ok(Array.isArray(sidecar.ui_config?.views) && sidecar.ui_config.views.length > 0);
    assert.equal(sidecar.ui_config.views[0].entrypoint, 'SIDECAR_UI_ENTRYPOINT_AUX_PANE');
    assert.equal(sidecar.ui_config.views[0].path, '/');
  });

  it('declares displayName and existing relative logo path in plugin.json', () => {
    const manifest = JSON.parse(readRepoFile('plugin.json'));
    assert.equal(typeof manifest.displayName, 'string');
    assert.ok(manifest.displayName.trim().length > 0);
    assert.equal(manifest.logo, 'assets/logo.svg');
    assert.equal(path.isAbsolute(manifest.logo), false);
    assert.equal(fs.existsSync(path.join(ROOT_DIR, manifest.logo)), true);
  });

  it('mounts settings-drawer.js without any .trigger icon button or triggerPosition control', () => {
    const env = createDrawerTestEnv({ winW: 1280, winH: 800 });
    const drawer = env.createSettingsDrawer({ getConfig: () => ({ theme: 'obsidian', accent: 'cobalt' }) });
    drawer.mount();

    const { shadow, trigger, panel, styleText } = env.getDrawerElements();
    assert.ok(shadow, 'shadow root should be mounted');
    assert.equal(trigger, null, 'Shadow DOM must not render any .trigger button');
    assert.equal(shadow.querySelectorAll('.trigger').length, 0);
    assert.equal(shadow.querySelector('[aria-label="入口位置"]'), null, 'triggerPosition control must be removed');
    assert.ok(panel, 'fallback keyboard drawer panel should exist');

    // Verify font stack & removal of -webkit-font-smoothing: antialiased
    const fontGroup = shadow.querySelector('[aria-label="字体"]');
    assert.equal(fontGroup.querySelectorAll('.seg-btn')[0].textContent, '原生');
    assert.ok(styleText.includes('var(--font-sans, system-ui'));
    assert.ok(styleText.includes('var(--font-mono, "JetBrains Mono"'));
    assert.equal(styleText.includes('-webkit-font-smoothing: antialiased'), false);
    assert.equal(styleText.includes('.trigger'), false);

    drawer.destroy();
  });

  it('toggles hidden drawer via Alt+Shift+G and Ctrl+Alt+G, clamps maxHeight to viewport, and cleans up on destroy()', () => {
    const env = createDrawerTestEnv({ winW: 1280, winH: 500 });
    const drawer = env.createSettingsDrawer({ getConfig: () => ({}) });
    drawer.mount();

    const { panel } = env.getDrawerElements();
    assert.equal(panel.classList.contains('open'), false);
    assert.equal(panel.style.top, '12px');
    assert.equal(panel.style.right, '12px');
    assert.equal(panel.style.maxHeight, '472px');

    // Alt+Shift+G opens
    assert.equal(env.dispatchWindowKeyDown({ altKey: true, shiftKey: true, code: 'KeyG', key: 'G' }), true);
    assert.equal(panel.classList.contains('open'), true);
    assert.equal(panel.getAttribute('data-anchor'), 'top-right');

    // Viewport resize clamps maxHeight safely within [180, 740] and winH - 28
    env.dispatchWindowResize(800, 320);
    assert.equal(panel.style.maxHeight, '292px');
    env.dispatchWindowResize(1440, 1080);
    assert.equal(panel.style.maxHeight, '740px');
    env.dispatchWindowResize(640, 140);
    assert.equal(panel.style.maxHeight, '180px');

    // Escape closes
    assert.equal(env.dispatchWindowKeyDown({ key: 'Escape' }), true);
    assert.equal(panel.classList.contains('open'), false);

    // Ctrl+Alt+G opens again, outside pointerdown closes
    assert.equal(env.dispatchWindowKeyDown({ ctrlKey: true, altKey: true, code: 'KeyG', key: 'g' }), true);
    assert.equal(panel.classList.contains('open'), true);
    const outsideEl = env.document.createElement('div');
    env.body.appendChild(outsideEl);
    env.dispatchDocPointerDown(outsideEl);
    assert.equal(panel.classList.contains('open'), false);

    // destroy() removes host and all event listeners
    assert.ok(env.windowListeners.has('keydown'));
    assert.ok(env.windowListeners.has('resize'));
    assert.ok(env.documentListeners.has('pointerdown'));

    drawer.destroy();

    assert.equal(env.activeTimers.size, 0);
    assert.equal(env.windowListeners.has('keydown'), false);
    assert.equal(env.windowListeners.has('resize'), false);
    assert.equal(env.documentListeners.has('pointerdown'), false);
    assert.equal(env.document.getElementById('agy-guise-drawer-host'), null);
  });
});

describe('Niri WM window controls adaptation', () => {
  it('detectWindowManager() detects niri via NIRI_SOCKET or desktop session env vars', () => {
    assert.equal(detectWindowManager({ NIRI_SOCKET: '/run/user/1000/niri.sock' }), 'niri');
    assert.equal(detectWindowManager({ XDG_CURRENT_DESKTOP: 'niri' }), 'niri');
    assert.equal(detectWindowManager({ XDG_CURRENT_DESKTOP: 'Niri:wlroots' }), 'niri');
    assert.equal(detectWindowManager({ XDG_SESSION_DESKTOP: 'niri' }), 'niri');
    assert.equal(detectWindowManager({ DESKTOP_SESSION: 'niri' }), 'niri');

    assert.equal(detectWindowManager({}), '');
    assert.equal(detectWindowManager(null), '');
    assert.equal(detectWindowManager({ NIRI_SOCKET: '   ', XDG_CURRENT_DESKTOP: 'GNOME' }), '');
    assert.equal(detectWindowManager({ XDG_CURRENT_DESKTOP: 'KDE', XDG_SESSION_DESKTOP: 'plasma' }), '');
  });

  it('buildInjectionBundle() embeds wm="niri" in Niri env and wm="" in non-Niri env', () => {
    const niriBundle = buildInjectionBundle(DEFAULT_CONFIG, {
      env: { NIRI_SOCKET: '/run/user/1000/niri.sock' },
    });
    assert.ok(niriBundle.expression.includes('"wm":"niri"'));

    const nonNiriBundle = buildInjectionBundle(DEFAULT_CONFIG, {
      env: { XDG_CURRENT_DESKTOP: 'GNOME' },
    });
    assert.ok(nonNiriBundle.expression.includes('"wm":""'));
    assert.equal(nonNiriBundle.expression.includes('"wm":"niri"'), false);

    // Verify runtime.js sets and cleans up data-guise-wm on <html>
    const runRuntime = (wmValue) => {
      const attrs = new Map();
      const root = {
        style: { setProperty() {}, removeProperty() {} },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
        hasAttribute(k) { return attrs.has(k); },
        removeAttribute(k) { attrs.delete(k); },
      };
      const hostEl = { getClientRects: () => [] };
      const bootstrap = {
        version: '0.1.4',
        codeHash: 'test-hash',
        css: '',
        config: { ...DEFAULT_CONFIG, prismRim: false },
        defaultConfig: DEFAULT_CONFIG,
        bindingName: '',
        wm: wmValue,
      };
      const win = {
        self: null,
        top: null,
        addEventListener() {},
        removeEventListener() {},
        getComputedStyle: () => ({ getPropertyValue: () => '' }),
      };
      win.self = win;
      win.top = win;
      const sandbox = {
        window: win,
        document: {
          readyState: 'complete',
          documentElement: root,
          head: null,
          body: null,
          querySelector: (sel) => (sel.includes('.agy-shell') ? hostEl : null),
          querySelectorAll: () => [],
          getElementById: () => null,
        },
        performance: { now: () => 100 },
        setTimeout: () => 0,
        clearTimeout() {},
        requestAnimationFrame: () => 0,
        cancelAnimationFrame() {},
        getComputedStyle: win.getComputedStyle,
        Object,
        Array,
        String,
        Number,
        Boolean,
        Math,
        JSON,
        isFinite,
        console,
        __AGY_GUISE_BOOTSTRAP__: bootstrap,
        __modules: {},
      };
      vm.runInNewContext(readRepoFile('src/browser/runtime.js'), sandbox);
      return { attrs, api: win.__agyGuise };
    };

    const niriRun = runRuntime(' Niri ');
    assert.equal(niriRun.attrs.get('data-guise-wm'), 'niri');
    niriRun.api.destroy();
    assert.equal(niriRun.attrs.has('data-guise-wm'), false);

    const emptyRun = runRuntime('');
    assert.equal(emptyRun.attrs.has('data-guise-wm'), false);
    emptyRun.attrs.set('data-guise-wm', 'stale');
    emptyRun.api.updateConfig({});
    assert.equal(emptyRun.attrs.has('data-guise-wm'), false);
  });

  it('surfaces.css scopes minimize/maximize hiding to [data-guise-wm="niri"] and preserves close button', () => {
    const css = readRepoFile('src/browser/skin/surfaces.css');
    const ruleIdx = css.indexOf('html[data-agy-guise="1"][data-guise-wm="niri"]');
    assert.notEqual(ruleIdx, -1, 'surfaces.css must contain Niri-scoped window controls rule');

    const blockEnd = css.indexOf('}', ruleIdx);
    assert.notEqual(blockEnd, -1);
    const niriBlock = css.slice(ruleIdx, blockEnd + 1);

    assert.ok(niriBlock.includes('display: none !important;'));
    assert.ok(niriBlock.includes('[data-testid="custom-window-controls"] > :not(:last-child)'));
    assert.ok(niriBlock.includes('[data-testid="custom-window-controls"] > div:only-child > :not(:last-child)'));
    assert.ok(niriBlock.includes('[aria-label*="close" i]'));
    assert.ok(niriBlock.includes('[aria-label*="关闭"]'));
    assert.ok(niriBlock.includes('[title*="close" i]'));
    assert.ok(niriBlock.includes('[title*="关闭"]'));
    assert.ok(niriBlock.includes('[data-testid*="close" i]'));
    assert.ok(niriBlock.includes('.window-controls-container :is(.window-minimize, .window-max-restore, .codicon-chrome-minimize, .codicon-chrome-maximize, .codicon-chrome-restore)'));

    // Ensure no rule hides window controls without [data-guise-wm="niri"]
    const outsideCss = css.slice(0, ruleIdx) + css.slice(blockEnd + 1);
    assert.equal(outsideCss.includes('custom-window-controls'), false);
    assert.equal(outsideCss.includes('window-controls-container'), false);
  });
});
