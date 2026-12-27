import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CONFIG_ENUMS,
  normalizeMascotValue,
  sanitizeConfig,
} from '../src/config/store.mjs';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(TEST_DIR, '..');

function createClassList(el) {
  const tokens = new Set();
  const syncAttr = () => {
    el._attrs.set('class', [...tokens].join(' '));
  };
  return {
    add(...names) {
      for (const n of names) {
        if (n) tokens.add(String(n));
      }
      syncAttr();
    },
    remove(...names) {
      for (const n of names) {
        tokens.delete(String(n));
      }
      syncAttr();
    },
    contains(name) {
      return tokens.has(String(name));
    },
    _syncFromString(str) {
      tokens.clear();
      for (const part of String(str || '').split(/\s+/)) {
        if (part) tokens.add(part);
      }
    },
  };
}

function matchesSimpleSelector(el, selector) {
  const trimmed = selector.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('.')) {
    return el.classList.contains(trimmed.slice(1));
  }
  return el.tagName.toLowerCase() === trimmed.toLowerCase();
}

function createMockDom() {
  const docListeners = new Map();
  const winListeners = new Map();
  const observers = [];
  const timeouts = new Map();
  let nextTimerId = 1;

  function makeElement(tagName, namespaceURI = null) {
    const el = {
      tagName: namespaceURI ? tagName : String(tagName).toUpperCase(),
      namespaceURI,
      ownerDocument: null,
      parentNode: null,
      children: [],
      _attrs: new Map(),
      _listeners: new Map(),
      clientWidth: 320,
      type: '',
      title: '',
      textContent: '',
      style: {},
      classList: null,
      get className() {
        return el._attrs.get('class') || '';
      },
      set className(val) {
        const str = String(val || '');
        el._attrs.set('class', str);
        el.classList._syncFromString(str);
      },
      setAttribute(name, value) {
        const key = String(name);
        const val = String(value);
        el._attrs.set(key, val);
        if (key === 'class') {
          el.classList._syncFromString(val);
        }
      },
      getAttribute(name) {
        const key = String(name);
        return el._attrs.has(key) ? el._attrs.get(key) : null;
      },
      removeAttribute(name) {
        const key = String(name);
        el._attrs.delete(key);
        if (key === 'class') {
          el.classList._syncFromString('');
        }
      },
      hasAttribute(name) {
        return el._attrs.has(String(name));
      },
      appendChild(child) {
        child.parentNode = el;
        el.children.push(child);
        return child;
      },
      removeChild(child) {
        const idx = el.children.indexOf(child);
        if (idx !== -1) el.children.splice(idx, 1);
        child.parentNode = null;
        return child;
      },
      addEventListener(type, fn) {
        if (!el._listeners.has(type)) el._listeners.set(type, new Set());
        el._listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        el._listeners.get(type)?.delete(fn);
      },
      querySelectorAll(selector) {
        const results = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (matchesSimpleSelector(child, selector)) {
              results.push(child);
            }
            walk(child);
          }
        };
        walk(el);
        return results;
      },
      querySelector(selector) {
        return el.querySelectorAll(selector)[0] || null;
      },
      closest(selector) {
        let cur = el;
        while (cur) {
          if (matchesSimpleSelector(cur, selector)) return cur;
          cur = cur.parentNode;
        }
        return null;
      },
    };
    el.classList = createClassList(el);
    el.ownerDocument = documentObj;
    return el;
  }

  let documentElement;
  let body;

  const documentObj = {
    hidden: false,
    defaultView: null,
    get documentElement() {
      return documentElement;
    },
    get body() {
      return body;
    },
    createElement(tag) {
      return makeElement(tag, null);
    },
    createElementNS(ns, tag) {
      return makeElement(tag, ns);
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn);
    },
  };

  documentElement = makeElement('html');
  body = makeElement('body');
  documentElement.appendChild(body);

  const windowObj = {
    document: documentObj,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    matchMedia() {
      return {
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      };
    },
    requestAnimationFrame(cb) {
      const id = nextTimerId++;
      const timer = setTimeout(() => cb(Date.now()), 0);
      timeouts.set(id, timer);
      return id;
    },
    cancelAnimationFrame(id) {
      const timer = timeouts.get(id);
      if (timer) {
        clearTimeout(timer);
        timeouts.delete(id);
      }
    },
  };
  documentObj.defaultView = windowObj;
  windowObj.window = windowObj;

  class MockMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.disconnected = false;
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
  }

  class MockResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.disconnected = false;
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
  }

  const hostEl = makeElement('div');
  body.appendChild(hostEl);

  const src = fs.readFileSync(path.join(ROOT_DIR, 'src/browser/gemini-pet-rig.js'), 'utf8');
  const __modules = {};
  const context = {
    window: windowObj,
    document: documentObj,
    __modules,
    MutationObserver: MockMutationObserver,
    ResizeObserver: MockResizeObserver,
    setTimeout(fn, delay) {
      const id = nextTimerId++;
      const timer = globalThis.setTimeout(fn, delay);
      if (typeof timer.unref === 'function') timer.unref();
      timeouts.set(id, timer);
      return id;
    },
    clearTimeout(id) {
      const timer = timeouts.get(id);
      if (timer) {
        globalThis.clearTimeout(timer);
        timeouts.delete(id);
      }
    },
    Object,
    Array,
    Number,
    String,
    Boolean,
    Math,
    Set,
    Map,
  };
  context.globalThis = context;

  vm.runInNewContext(src, context);

  return {
    api: __modules.GeminiPetRig,
    hostEl,
    observers,
    docListeners,
    winListeners,
  };
}

describe('gemini-pet-rig & Gemini preset integration', () => {
  it('mounts stage with Canvas peek layer, bridge, and 4 orbs, handles states/events/yield/reducedMotion, and removes DOM on destroy()', () => {
    const dom = createMockDom();
    assert.equal(typeof dom.api?.mountGeminiPetStage, 'function');

    const stage = dom.api.mountGeminiPetStage(dom.hostEl, {
      effort: 'medium',
      reducedMotion: false,
      getAssetOrigin: () => '',
    });
    assert.ok(stage);

    const rootEl = dom.hostEl.querySelector('.ag-guise-gemini-pet');
    assert.ok(rootEl, 'expected .ag-guise-gemini-pet root element');

    const bridgeEl = rootEl.querySelector('.ag-gemini-bridge');
    assert.ok(bridgeEl, 'expected .ag-gemini-bridge hover bridge');

    const catEl = rootEl.querySelector('.ag-gemini-cat');
    assert.ok(catEl, 'expected .ag-gemini-cat button');

    const canvasEl = rootEl.querySelector('.ag-gemini-canvas');
    assert.ok(canvasEl, 'expected .ag-gemini-canvas inside gemini pet');
    assert.equal(canvasEl.tagName, 'CANVAS');
    assert.equal(Number(canvasEl.width || canvasEl.getAttribute('width')), 528);
    assert.equal(Number(canvasEl.height || canvasEl.getAttribute('height')), 312);

    const orbs = rootEl.querySelectorAll('.ag-gemini-orb');
    assert.equal(orbs.length, 4);
    assert.deepEqual(
      orbs.map((orb) => orb.getAttribute('data-action')),
      ['blur', 'aura', 'bg', 'settings'],
    );

    stage.setState('thinking', { effort: 'xhigh' });
    assert.equal(rootEl.getAttribute('data-state'), 'thinking');
    assert.equal(rootEl.getAttribute('data-effort'), 'xhigh');

    stage.setState('streaming');
    assert.equal(rootEl.getAttribute('data-state'), 'streaming');

    stage.notify('streamDone', { error: false });
    assert.equal(rootEl.getAttribute('data-state'), 'celebrate');

    stage.notify('doze');
    assert.equal(rootEl.getAttribute('data-state'), 'doze');

    stage.setYield('peek');
    assert.equal(rootEl.getAttribute('data-yield'), 'peek');
    assert.equal(dom.hostEl.getAttribute('data-ag-mascot-peek'), '1');

    stage.setReducedMotion(true);
    assert.equal(rootEl.classList.contains('is-paused'), true);

    stage.destroy();
    assert.equal(dom.hostEl.querySelector('.ag-guise-gemini-pet'), null);
    assert.equal(dom.hostEl.children.length, 0);
    assert.equal(rootEl.parentNode, null);
    assert.equal(dom.hostEl.hasAttribute('data-ag-mascot-peek'), false);
    assert.ok(dom.observers.every((obs) => obs.disconnected));
  });

  it('validates starvault, astra, astra-light themes, starvault/astra bgShader, and gemini mascot in store.mjs', () => {
    for (const theme of ['starvault', 'astra', 'astra-light']) {
      assert.ok(CONFIG_ENUMS.theme.includes(theme), `missing theme ${theme}`);
      assert.equal(sanitizeConfig({ theme }).theme, theme);
      assert.equal(sanitizeConfig({ theme: ` ${theme.toUpperCase()} ` }).theme, theme);
    }

    for (const bgShader of ['starvault', 'astra']) {
      assert.ok(CONFIG_ENUMS.bgShader.includes(bgShader), `missing bgShader ${bgShader}`);
      assert.equal(sanitizeConfig({ bgShader }).bgShader, bgShader);
      assert.equal(sanitizeConfig({ bgShader: ` ${bgShader.toUpperCase()} ` }).bgShader, bgShader);
    }

    assert.ok(CONFIG_ENUMS.mascot.includes('gemini'));
    assert.equal(normalizeMascotValue('gemini'), 'gemini');
    assert.equal(normalizeMascotValue(' GEMINI '), 'gemini');
    assert.equal(sanitizeConfig({ mascot: 'gemini' }).mascot, 'gemini');
    assert.equal(sanitizeConfig({ mascot: 'GEMINI' }).mascot, 'gemini');
  });

  it('ensures aura.js and ripple-field.js use complete light theme set instead of hardcoded resolvedTheme === "light"', () => {
    const expectedLightThemes = ['light', 'paper', 'washi-light', 'eclipse-light', 'astra-light'];

    for (const relPath of ['src/browser/aura.js', 'src/browser/ripple-field.js']) {
      const source = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      const lightSetMatch = source.match(/const\s+LIGHT_THEMES\s*=\s*new\s+Set\(\[([^\]]+)\]\)/);
      assert.ok(lightSetMatch, `expected LIGHT_THEMES Set in ${relPath}`);

      for (const theme of expectedLightThemes) {
        assert.match(
          lightSetMatch[1],
          new RegExp(`['"]${theme}['"]`),
          `expected ${theme} in LIGHT_THEMES of ${relPath}`,
        );
      }

      assert.match(source, /LIGHT_THEMES\.has\(/, `expected LIGHT_THEMES.has(...) check in ${relPath}`);
      assert.doesNotMatch(
        source,
        /resolvedTheme\s*===\s*['"]light['"]/,
        `unexpected hardcoded resolvedTheme === 'light' in ${relPath}`,
      );
    }
  });

  it('defines pure-CSS @keyframes ag-gemini-breathe in effects.css and disables it under is-paused and prefers-reduced-motion', () => {
    const effectsCss = fs.readFileSync(path.join(ROOT_DIR, 'src', 'browser', 'skin', 'effects.css'), 'utf8');

    assert.match(
      effectsCss,
      /@keyframes\s+ag-gemini-breathe\s*\{[\s\S]*?transform:\s*translateY\([^)]+\)\s*scaleY\([^)]+\)/,
      'expected @keyframes ag-gemini-breathe transform breathing keyframes in effects.css',
    );
    assert.match(
      effectsCss,
      /\.ag-guise-gemini-pet:not\(\.is-paused\):not\(\[data-state="doze"\]\)\s+\.ag-gemini-canvas\s*\{[^}]*animation:\s*ag-gemini-breathe\b/,
      'expected .ag-gemini-canvas to apply ag-gemini-breathe when active and not paused/dozing',
    );

    const pauseBlockMatch = effectsCss.match(
      /\/\* Pause & Reduced Motion Enforcement \*\/([\s\S]*?)@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)\s*\{([\s\S]*?)\}\s*$/,
    );
    assert.ok(pauseBlockMatch, 'expected Pause & Reduced Motion Enforcement section and @media (prefers-reduced-motion: reduce) block in effects.css');

    const [, pauseSection, reducedMotionMediaBlock] = pauseBlockMatch;
    assert.match(
      pauseSection,
      /\.ag-guise-gemini-pet\.is-paused\s+\.ag-gemini-canvas[\s\S]*?animation:\s*none\s*!important;[\s\S]*?animation-play-state:\s*paused\s*!important;/,
      'expected is-paused rule to disable breathing animation on .ag-gemini-canvas',
    );
    assert.match(
      reducedMotionMediaBlock,
      /\.ag-gemini-canvas[\s\S]*?animation:\s*none\s*!important;[\s\S]*?animation-play-state:\s*paused\s*!important;/,
      'expected @media (prefers-reduced-motion: reduce) to disable breathing animation on .ag-gemini-canvas',
    );
  });
});
