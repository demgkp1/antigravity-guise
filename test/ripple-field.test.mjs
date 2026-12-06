import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

function createMockDomEnv() {
  let nextRafId = 1;
  let nowMs = 1000;
  const rafQueue = new Map();
  const rafCalls = [];
  const drawStats = {
    drawImage: 0,
    prismDrawImage: 0,
    maxDrawAlpha: 0,
    arc: 0,
    moveTo: 0,
    lineTo: 0,
    stroke: 0,
    fill: 0,
    fillText: 0,
    clearRect: 0,
  };
  const mutationObservers = [];
  const resizeObservers = [];

  function createStyleObj() {
    const props = new Map();
    const style = {
      setProperty(name, value, priority = '') {
        props.set(name, { value: String(value), priority: String(priority || '') });
        style[name] = String(value);
      },
      getPropertyValue(name) {
        return props.has(name) ? props.get(name).value : (style[name] || '');
      },
      getPropertyPriority(name) {
        return props.has(name) ? props.get(name).priority : '';
      },
      removeProperty(name) {
        props.delete(name);
        delete style[name];
      },
    };
    return style;
  }

  function make2dContext() {
    const ctx2d = {
      font: '',
      textAlign: 'start',
      textBaseline: 'alphabetic',
      fillStyle: '#000',
      strokeStyle: '#000',
      globalAlpha: 1,
      lineWidth: 1,
      lineCap: 'butt',
      setTransform() {},
      clearRect() {
        drawStats.clearRect += 1;
      },
      fillText() {
        drawStats.fillText += 1;
      },
      drawImage(_img, _sx, sy, _sw, sh) {
        drawStats.drawImage += 1;
        if (ctx2d.globalAlpha > drawStats.maxDrawAlpha) {
          drawStats.maxDrawAlpha = ctx2d.globalAlpha;
        }
        if (typeof sy === 'number' && typeof sh === 'number' && sh > 0 && sy >= sh * 4) {
          drawStats.prismDrawImage += 1;
        }
      },
      beginPath() {},
      arc() {
        drawStats.arc += 1;
      },
      ellipse() {
        drawStats.arc += 1;
      },
      moveTo() {
        drawStats.moveTo += 1;
      },
      lineTo() {
        drawStats.lineTo += 1;
      },
      stroke() {
        drawStats.stroke += 1;
      },
      fill() {
        drawStats.fill += 1;
      },
      createLinearGradient() {
        return {
          addColorStop() {},
        };
      },
    };
    return ctx2d;
  }

  function matchesCompound(el, compound) {
    if (!el || el.nodeType !== 1 || !compound) return false;
    let rest = compound.trim();
    if (!rest) return false;

    if (rest.endsWith(':first-child')) {
      if (!el.parentNode || el.parentNode.firstChild !== el) return false;
      rest = rest.slice(0, -':first-child'.length);
    }

    const tagMatch = rest.match(/^[a-zA-Z][a-zA-Z0-9-]*/);
    if (tagMatch) {
      if (el.tagName !== tagMatch[0].toUpperCase()) return false;
      rest = rest.slice(tagMatch[0].length);
    }

    while (rest.length > 0) {
      if (rest[0] === '.') {
        const m = rest.match(/^\.([^\s.#\[:]+)/);
        if (!m || !el.className.split(/\s+/).includes(m[1])) return false;
        rest = rest.slice(m[0].length);
      } else if (rest[0] === '#') {
        const m = rest.match(/^#([^\s.#\[:]+)/);
        if (!m || el.id !== m[1]) return false;
        rest = rest.slice(m[0].length);
      } else if (rest[0] === '[') {
        const m = rest.match(/^\[([^=\]]+)(?:="([^"]*)")?\]/);
        if (!m) return false;
        if (m[2] !== undefined) {
          if (el.getAttribute(m[1]) !== m[2]) return false;
        } else if (!el.hasAttribute(m[1])) {
          return false;
        }
        rest = rest.slice(m[0].length);
      } else {
        return false;
      }
    }
    return true;
  }

  function matchesSimpleSelector(el, selector) {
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

  function createElement(tagName) {
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: tagName.toUpperCase(),
      nodeType: 1,
      id: '',
      className: '',
      textContent: '',
      parentNode: null,
      parentElement: null,
      isConnected: false,
      style: createStyleObj(),
      width: 0,
      height: 0,
      get childNodes() {
        return children;
      },
      get firstChild() {
        return children[0] || null;
      },
      get nextSibling() {
        if (!el.parentNode) return null;
        const siblings = el.parentNode.childNodes;
        const idx = siblings.indexOf(el);
        return idx >= 0 && idx + 1 < siblings.length ? siblings[idx + 1] : null;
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
        return el.insertBefore(child, null);
      },
      insertBefore(newNode, refNode) {
        if (newNode.parentNode) {
          newNode.parentNode.removeChild(newNode);
        }
        const idx = refNode ? children.indexOf(refNode) : -1;
        if (idx >= 0) {
          children.splice(idx, 0, newNode);
        } else {
          children.push(newNode);
        }
        newNode.parentNode = el;
        newNode.parentElement = el;
        propagateConnected(newNode, el.isConnected);
        return newNode;
      },
      removeChild(child) {
        const idx = children.indexOf(child);
        if (idx >= 0) {
          children.splice(idx, 1);
          child.parentNode = null;
          child.parentElement = null;
          propagateConnected(child, false);
        }
        return child;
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
          if (matchesSimpleSelector(cur, selector)) return cur;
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
      getBoundingClientRect() {
        return { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 };
      },
    };

    if (tagName.toLowerCase() === 'canvas') {
      const ctx2d = make2dContext();
      el.getContext = (type) => (type === '2d' ? ctx2d : null);
    }

    return el;
  }

  function propagateConnected(node, connected) {
    node.isConnected = connected;
    for (const child of node.childNodes) {
      propagateConnected(child, connected);
    }
  }

  function collectMatches(root, selector, out) {
    for (const child of root.childNodes) {
      if (matchesSimpleSelector(child, selector)) {
        out.push(child);
      }
      collectMatches(child, selector, out);
    }
  }

  const documentElement = createElement('html');
  documentElement.isConnected = true;
  documentElement.setAttribute('data-agy-guise', '1');
  documentElement.setAttribute('data-guise-theme', 'obsidian');
  documentElement.setAttribute('data-guise-accent', 'cobalt');

  const head = createElement('head');
  const body = createElement('body');
  documentElement.appendChild(head);
  documentElement.appendChild(body);

  function findById(root, id) {
    if (root.id === id) return root;
    for (const child of root.childNodes) {
      const hit = findById(child, id);
      if (hit) return hit;
    }
    return null;
  }

  const document = {
    documentElement,
    head,
    body,
    hidden: false,
    createElement,
    getElementById(id) {
      return findById(documentElement, id);
    },
    querySelectorAll(selector) {
      return documentElement.querySelectorAll(selector);
    },
    addEventListener() {},
    removeEventListener() {},
  };

  class MockMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.observations = [];
      this.disconnected = false;
      mutationObservers.push(this);
    }
    observe(target, options) {
      this.observations.push({ target, options });
    }
    disconnect() {
      this.disconnected = true;
    }
  }

  class MockResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.targets = [];
      this.disconnected = false;
      resizeObservers.push(this);
    }
    observe(target) {
      this.targets.push(target);
    }
    disconnect() {
      this.disconnected = true;
    }
  }

  const windowListeners = new Map();

  function getCaptureFlag(opts) {
    return typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
  }

  const windowObj = {
    devicePixelRatio: 1,
    getComputedStyle(el) {
      return {
        display: 'block',
        visibility: 'visible',
        opacity: '1',
        position: (el && el.style && el.style.getPropertyValue('position')) || 'relative',
      };
    },
    matchMedia() {
      return {
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      };
    },
    addEventListener(type, fn, opts) {
      if (typeof fn !== 'function') return;
      const capture = getCaptureFlag(opts);
      const list = windowListeners.get(type) || [];
      if (!list.some((item) => item.fn === fn && item.capture === capture)) {
        list.push({ fn, capture });
        windowListeners.set(type, list);
      }
    },
    removeEventListener(type, fn, opts) {
      const list = windowListeners.get(type);
      if (!list) return;
      const capture = getCaptureFlag(opts);
      windowListeners.set(
        type,
        list.filter((item) => item.fn !== fn || item.capture !== capture),
      );
    },
  };

  function dispatchWindowEvent(type, eventObj) {
    const list = windowListeners.get(type) || [];
    for (const item of list.slice()) {
      item.fn(eventObj);
    }
  }

  function requestAnimationFrame(cb) {
    const id = nextRafId;
    nextRafId += 1;
    rafQueue.set(id, cb);
    rafCalls.push(id);
    return id;
  }

  function cancelAnimationFrame(id) {
    rafQueue.delete(id);
  }

  function flushNextRaf(stepMs = 40) {
    const first = rafQueue.entries().next();
    if (first.done) return false;
    const [id, cb] = first.value;
    rafQueue.delete(id);
    nowMs += stepMs;
    cb(nowMs);
    return true;
  }

  const __modules = {};
  const sandbox = {
    window: windowObj,
    document,
    MutationObserver: MockMutationObserver,
    ResizeObserver: MockResizeObserver,
    requestAnimationFrame,
    cancelAnimationFrame,
    performance: {
      now: () => nowMs,
    },
    setTimeout,
    clearTimeout,
    Float32Array,
    Uint8Array,
    Math,
    __modules,
  };

  return {
    sandbox,
    document,
    body,
    rafQueue,
    rafCalls,
    drawStats,
    mutationObservers,
    resizeObservers,
    flushNextRaf,
    advanceTime(ms) {
      nowMs += ms;
      return nowMs;
    },
    dispatchWindowEvent,
    resetDrawStats() {
      for (const k of Object.keys(drawStats)) {
        drawStats[k] = 0;
      }
    },
  };
}

describe('ripple-field regressions & runtime integration', () => {
  it('surfaces.css decouples transparency/stacking rules from bottomAura-only binding', () => {
    const css = readRepoFile('src/browser/skin/surfaces.css');
    const sharedPrefix = ':is([data-guise-aura="on"], [data-guise-ripple]:not([data-guise-ripple="off"]))';

    const expectedSelectors = [
      `html[data-agy-guise="1"]${sharedPrefix} .agy-home:not([data-has-browser-hole="true"])`,
      `html[data-agy-guise="1"]${sharedPrefix} .agy-home:not([data-has-browser-hole="true"]) > :not([data-agy-guise-own="1"])`,
      `html[data-agy-guise="1"]${sharedPrefix} [data-testid="conversation-view"]:not([data-has-browser-hole="true"])`,
      `html[data-agy-guise="1"]${sharedPrefix} [data-testid="autoscroll-viewport"]:not([data-has-browser-hole="true"])`,
      `html[data-agy-guise="1"]${sharedPrefix} [data-agy-guise-conv-seat="1"] > [data-testid="conversation-view"]:not([data-has-browser-hole="true"])`,
    ];

    for (const sel of expectedSelectors) {
      assert.ok(css.includes(sel), `Expected selector not found in surfaces.css: ${sel}`);
    }

    // Ensure no rule hard-binds [data-guise-aura="on"] outside :is([data-guise-aura="on"], [data-guise-ripple]:not([data-guise-ripple="off"]))
    const auraMatches = css.match(/\[data-guise-aura="on"\]/g) || [];
    const decoupledMatches = css.match(
      /:is\(\[data-guise-aura="on"\],\s*\[data-guise-ripple\]:not\(\[data-guise-ripple="off"\]\)\)/g,
    ) || [];
    assert.ok(auraMatches.length > 0);
    assert.equal(
      auraMatches.length,
      decoupledMatches.length,
      'Found [data-guise-aura="on"] rule not decoupled with [data-guise-ripple]:not([data-guise-ripple="off"])',
    );
  });

  it('ripple-field.js and aura.js preserve observer, browser-hole, and backdrop prefix invariants', () => {
    const rippleSrc = readRepoFile('src/browser/ripple-field.js');
    const auraSrc = readRepoFile('src/browser/aura.js');

    // 1. ripple-field.js domObserver watches attributes: true & ['style', 'class', 'hidden', 'aria-hidden']
    assert.match(
      rippleSrc,
      /domObserver\.observe\([^,]+,\s*\{[\s\S]*?attributes:\s*true,[\s\S]*?attributeFilter:\s*\['style',\s*'class',\s*'hidden',\s*'aria-hidden'\]/,
    );

    // 2. ripple-field.js envObserver & isEnvironmentPaused() both handle data-has-drawer-browser-hole
    assert.match(
      rippleSrc,
      /function isEnvironmentPaused\(\)[\s\S]*?getAttribute\('data-has-drawer-browser-hole'\)\s*===\s*'true'/,
    );
    assert.match(
      rippleSrc,
      /envObserver\.observe\(document\.body,\s*\{[\s\S]*?attributeFilter:\s*\[[^\]]*'data-has-drawer-browser-hole'/,
    );

    // 3. Both ripple-field.js and aura.js use isInOwnBackdropPrefix and ignore areAllOwnNodes childList mutations
    for (const [name, src] of [['ripple-field.js', rippleSrc], ['aura.js', auraSrc]]) {
      assert.match(src, /function isInOwnBackdropPrefix\(parent,\s*el\)/, `${name} missing isInOwnBackdropPrefix`);
      assert.match(src, /if\s*\(!isInOwnBackdropPrefix\(nextSeatEl,\s*hostEl\)\)/, `${name} not checking isInOwnBackdropPrefix`);
      assert.match(
        src,
        /if\s*\(m\.type\s*===\s*'childList'\s*&&\s*areAllOwnNodes\(m\.addedNodes\)\s*&&\s*areAllOwnNodes\(m\.removedNodes\)\)\s*\{\s*continue;\s*\}/,
        `${name} not ignoring own-node childList mutations`,
      );
    }
  });

  it('mounts behind conversation-view after aura host, renders visible particles across styles, and cleans up on destroy', () => {
    const env = createMockDomEnv();
    const rippleCode = readRepoFile('src/browser/ripple-field.js');
    vm.runInNewContext(rippleCode, env.sandbox);

    assert.equal(typeof env.sandbox.__modules.createRippleField, 'function');

    // Build seatEl -> [auraHost (own=1), conversation-view]
    const seatEl = env.document.createElement('div');
    const auraHost = env.document.createElement('div');
    auraHost.className = 'agy-guise-aura-host';
    auraHost.setAttribute('data-agy-guise-own', '1');
    const convView = env.document.createElement('div');
    convView.setAttribute('data-testid', 'conversation-view');

    seatEl.appendChild(auraHost);
    seatEl.appendChild(convView);
    env.body.appendChild(seatEl);

    let activeConfig = {
      chatRipple: 'subtle',
      rippleStyle: 'ripple',
      theme: 'obsidian',
      accent: 'cobalt',
    };

    const instance = env.sandbox.__modules.createRippleField({
      getConfig: () => activeConfig,
    });

    instance.mount(activeConfig);

    // 1. Verify .agy-guise-ripple-host is mounted between auraHost and convView
    assert.equal(seatEl.childNodes.length, 3);
    assert.equal(seatEl.childNodes[0], auraHost, 'auraHost must remain firstChild');
    const rippleHost = seatEl.childNodes[1];
    assert.equal(rippleHost.className, 'agy-guise-ripple-host');
    assert.equal(rippleHost.getAttribute('data-agy-guise-own'), '1');
    assert.equal(seatEl.childNodes[2], convView, 'conversation-view must stay after backdrop hosts');

    // 2. Verify requestAnimationFrame scheduled and default subtle ripple drew visible glyphs via drawImage
    assert.ok(env.rafCalls.length >= 1, 'Expected requestAnimationFrame to be scheduled');
    assert.ok(env.drawStats.drawImage > 0, `Expected drawImage > 0 for subtle ripple, got ${env.drawStats.drawImage}`);

    // Step one rAF tick to confirm scheduled loop renders cleanly without throwing
    assert.equal(env.flushNextRaf(40), true);

    // 3. Switch to stardust, rain, and constellation styles and verify each triggers actual drawing
    const styleAssertions = [
      {
        style: 'stardust',
        check: (stats) => stats.arc > 0 && stats.fill > 0,
      },
      {
        style: 'rain',
        check: (stats) => stats.moveTo > 0 && stats.stroke > 0,
      },
      {
        style: 'constellation',
        check: (stats) => (stats.arc > 0 && stats.fill > 0) || (stats.moveTo > 0 && stats.stroke > 0),
      },
    ];

    for (const spec of styleAssertions) {
      env.resetDrawStats();
      activeConfig = { ...activeConfig, rippleStyle: spec.style };
      assert.doesNotThrow(() => instance.update(activeConfig));
      assert.doesNotThrow(() => env.flushNextRaf(40));
      assert.ok(
        spec.check(env.drawStats),
        `Style "${spec.style}" did not invoke expected 2D drawing calls: ${JSON.stringify(env.drawStats)}`,
      );
    }

    // 4. Destroy removes ripple host & style while preserving aura host and conversation view
    assert.doesNotThrow(() => instance.destroy());
    assert.equal(seatEl.childNodes.length, 2);
    assert.equal(seatEl.childNodes[0], auraHost);
    assert.equal(seatEl.childNodes[1], convView);
    assert.equal(env.document.getElementById('agy-guise-ripple-style'), null);
  });

  it('ripple-field.js restricts sidebar-split ignore selector to first child and guards via isPointerTargetIgnored', () => {
    const rippleSrc = readRepoFile('src/browser/ripple-field.js');

    for (const constName of ['INTERACTIVE_DOWN_SELECTOR', 'POINTER_IGNORE_SELECTOR']) {
      const blockMatch = rippleSrc.match(new RegExp(`const\\s+${constName}\\s*=\\s*\\[([\\s\\S]*?)\\]\\.join`));
      assert.ok(blockMatch, `Missing ${constName} definition`);
      const body = blockMatch[1];
      assert.ok(
        body.includes('\'[data-testid="sidebar-split"] > div:first-child\''),
        `${constName} must match [data-testid="sidebar-split"] > div:first-child`,
      );
      assert.doesNotMatch(
        body,
        /'\[data-testid="sidebar-split"\]'/,
        `${constName} must not blacklist the entire [data-testid="sidebar-split"] wrapper`,
      );
    }

    assert.match(
      rippleSrc,
      /function isPointerTargetIgnored\(tgt,\s*selector\)[\s\S]*?matched\.contains\(seatEl\)[\s\S]*?matched\.contains\(viewEl\)/,
    );
    assert.match(
      rippleSrc,
      /window\.addEventListener\('pointermove',\s*onPointerMove,\s*\{[^}]*capture:\s*true/,
    );
    assert.match(
      rippleSrc,
      /window\.addEventListener\('pointerdown',\s*onPointerDown,\s*\{[^}]*capture:\s*true/,
    );
  });

  it('ignores sidebar-pane pointermove while accumulating high-rate pointermove and pointerdown in conversation-view under sidebar-split', () => {
    const createConversationTree = (env) => {
      const sidebarSplit = env.document.createElement('div');
      sidebarSplit.setAttribute('data-testid', 'sidebar-split');
      const sidebarPane = env.document.createElement('div');
      sidebarPane.className = 'sidebar-pane';
      const mainPane = env.document.createElement('div');
      mainPane.className = 'main-pane';
      const seat = env.document.createElement('div');
      seat.className = 'seat';
      const convView = env.document.createElement('div');
      convView.setAttribute('data-testid', 'conversation-view');
      const msgBg = env.document.createElement('div');
      msgBg.className = 'msg-bg';

      convView.appendChild(msgBg);
      seat.appendChild(convView);
      mainPane.appendChild(seat);
      sidebarSplit.appendChild(sidebarPane);
      sidebarSplit.appendChild(mainPane);
      env.body.appendChild(sidebarSplit);

      return { sidebarPane, msgBg };
    };

    const config = {
      chatRipple: 'subtle',
      rippleStyle: 'ripple',
      rippleInteractiveOnly: true,
      theme: 'obsidian',
      accent: 'cobalt',
    };

    // Case 1: idle -> sidebar-pane ignored -> high-rate small-step pointermove on .msg-bg injects & draws wave
    {
      const env = createMockDomEnv();
      vm.runInNewContext(readRepoFile('src/browser/ripple-field.js'), env.sandbox);
      const { sidebarPane, msgBg } = createConversationTree(env);

      const instance = env.sandbox.__modules.createRippleField({ getConfig: () => config });
      instance.mount(config);

      // Initial idle state under rippleInteractiveOnly: true must not draw glyphs
      assert.equal(env.drawStats.drawImage, 0);
      assert.equal(env.flushNextRaf(40), true);
      assert.equal(env.drawStats.drawImage, 0);

      // Pointermove inside sidebar-pane (.sidebar-split > div:first-child) must be ignored
      for (let i = 0; i < 5; i += 1) {
        env.advanceTime(8);
        env.dispatchWindowEvent('pointermove', {
          target: sidebarPane,
          clientX: 40 + i * 2,
          clientY: 120,
        });
      }
      assert.equal(env.flushNextRaf(40), true);
      assert.equal(env.drawStats.drawImage, 0, 'Expected sidebar-pane pointermove to be ignored');

      // High-polling-rate small-step pointermove (+2px every 8ms, 5 times) inside .msg-bg accumulates >= 4px
      for (let i = 0; i < 5; i += 1) {
        env.advanceTime(8);
        env.dispatchWindowEvent('pointermove', {
          target: msgBg,
          clientX: 200 + i * 2,
          clientY: 240,
        });
      }
      assert.equal(env.flushNextRaf(40), true);
      assert.ok(
        env.drawStats.drawImage > 0,
        `Expected drawImage > 0 after accumulated pointermove on .msg-bg, got ${env.drawStats.drawImage}`,
      );

      instance.destroy();
    }

    // Case 2: pointerdown (button: 0) on .msg-bg inside sidebar-split injects & draws wave from clean idle state
    {
      const env = createMockDomEnv();
      vm.runInNewContext(readRepoFile('src/browser/ripple-field.js'), env.sandbox);
      const { msgBg } = createConversationTree(env);

      const instance = env.sandbox.__modules.createRippleField({ getConfig: () => config });
      instance.mount(config);
      assert.equal(env.flushNextRaf(40), true);
      assert.equal(env.drawStats.drawImage, 0);

      env.advanceTime(16);
      env.dispatchWindowEvent('pointerdown', {
        button: 0,
        target: msgBg,
        clientX: 260,
        clientY: 280,
      });
      assert.ok(
        env.drawStats.drawImage > 0,
        `Expected drawImage > 0 after pointerdown on .msg-bg, got ${env.drawStats.drawImage}`,
      );

      instance.destroy();
    }
  });

  it('keeps background glyphs visible and blocks pointermove/pointerdown waves when ripplePointer is false, recovering when toggled back to true', () => {
    const createConversationTree = (env) => {
      const seatEl = env.document.createElement('div');
      const convView = env.document.createElement('div');
      convView.setAttribute('data-testid', 'conversation-view');
      const msgBg = env.document.createElement('div');
      msgBg.className = 'msg-bg';

      convView.appendChild(msgBg);
      seatEl.appendChild(convView);
      env.body.appendChild(seatEl);

      return { convView, msgBg };
    };

    // Case 1: ripplePointer: false + rippleInteractiveOnly: true still renders background glyphs and ignores high-rate pointermove + pointerdown
    {
      const env = createMockDomEnv();
      vm.runInNewContext(readRepoFile('src/browser/ripple-field.js'), env.sandbox);
      const { msgBg } = createConversationTree(env);

      const config = {
        chatRipple: 'subtle',
        rippleStyle: 'ripple',
        rippleInteractiveOnly: true,
        ripplePointer: false,
        theme: 'obsidian',
        accent: 'cobalt',
      };

      const instance = env.sandbox.__modules.createRippleField({ getConfig: () => config });
      instance.mount(config);

      // Background particles still render (not blank) even though rippleInteractiveOnly: true
      assert.ok(env.drawStats.drawImage > 0, 'Expected background glyphs to draw when ripplePointer is false');
      assert.equal(env.drawStats.prismDrawImage, 0);
      assert.ok(env.drawStats.maxDrawAlpha <= 0.16, `Unexpected wave alpha in idle state: ${env.drawStats.maxDrawAlpha}`);

      env.resetDrawStats();

      // High-rate pointermove on conversation-view must not inject wave
      for (let i = 0; i < 6; i += 1) {
        env.advanceTime(8);
        env.dispatchWindowEvent('pointermove', {
          target: msgBg,
          clientX: 220 + i * 6,
          clientY: 260,
        });
      }

      // pointerdown must be intercepted without synchronous renderFrame or wave injection
      const drawsBeforeDown = env.drawStats.drawImage;
      env.advanceTime(16);
      env.dispatchWindowEvent('pointerdown', {
        button: 0,
        target: msgBg,
        clientX: 260,
        clientY: 280,
      });
      assert.equal(
        env.drawStats.drawImage,
        drawsBeforeDown,
        'Expected pointerdown not to trigger synchronous render when ripplePointer is false',
      );

      assert.equal(env.flushNextRaf(40), true);
      assert.ok(env.drawStats.drawImage > 0, 'Expected background glyphs to continue rendering');
      assert.equal(env.drawStats.prismDrawImage, 0, 'Expected no wave prism dispersion when ripplePointer is false');
      assert.ok(
        env.drawStats.maxDrawAlpha <= 0.16,
        `Expected idle-only alpha <= 0.16 when ripplePointer is false, got ${env.drawStats.maxDrawAlpha}`,
      );

      instance.destroy();
    }

    // Case 2: toggle ripplePointer true -> false -> true via update()
    {
      const env = createMockDomEnv();
      vm.runInNewContext(readRepoFile('src/browser/ripple-field.js'), env.sandbox);
      const { msgBg } = createConversationTree(env);

      let activeConfig = {
        chatRipple: 'subtle',
        rippleStyle: 'ripple',
        rippleInteractiveOnly: true,
        ripplePointer: true,
        theme: 'obsidian',
        accent: 'cobalt',
      };

      const instance = env.sandbox.__modules.createRippleField({ getConfig: () => activeConfig });
      instance.mount(activeConfig);

      // Initially silent under ripplePointer: true + rippleInteractiveOnly: true
      assert.equal(env.drawStats.drawImage, 0);
      assert.equal(env.flushNextRaf(40), true);
      assert.equal(env.drawStats.drawImage, 0);

      // Trigger pointerdown -> draws wave synchronously
      env.advanceTime(16);
      env.dispatchWindowEvent('pointerdown', {
        button: 0,
        target: msgBg,
        clientX: 260,
        clientY: 280,
      });
      assert.ok(env.drawStats.drawImage > 0, 'Expected pointerdown to draw wave when ripplePointer is true');
      assert.ok(env.drawStats.prismDrawImage > 0, 'Expected wave crest prism draws on pointerdown');
      assert.ok(env.drawStats.maxDrawAlpha > 0.2, `Expected wave alpha > 0.2, got ${env.drawStats.maxDrawAlpha}`);

      // Toggle ripplePointer to false via update() -> clears active wave & blocks pointer events while keeping background
      activeConfig = { ...activeConfig, ripplePointer: false };
      instance.update(activeConfig);
      env.resetDrawStats();

      assert.equal(env.flushNextRaf(40), true);
      assert.ok(env.drawStats.drawImage > 0, 'Expected background glyphs after toggling ripplePointer to false');
      assert.equal(env.drawStats.prismDrawImage, 0, 'Expected active wave cleared when ripplePointer becomes false');
      assert.ok(env.drawStats.maxDrawAlpha <= 0.16);

      env.resetDrawStats();
      for (let i = 0; i < 6; i += 1) {
        env.advanceTime(8);
        env.dispatchWindowEvent('pointermove', {
          target: msgBg,
          clientX: 300 + i * 6,
          clientY: 260,
        });
      }
      env.advanceTime(16);
      env.dispatchWindowEvent('pointerdown', {
        button: 0,
        target: msgBg,
        clientX: 320,
        clientY: 280,
      });
      assert.equal(env.drawStats.drawImage, 0, 'Expected pointerdown intercepted synchronously when ripplePointer is false');
      assert.equal(env.flushNextRaf(40), true);
      assert.equal(env.drawStats.prismDrawImage, 0, 'Expected pointermove/pointerdown blocked when ripplePointer is false');
      assert.ok(env.drawStats.maxDrawAlpha <= 0.16);

      // Toggle ripplePointer back to true -> recovers interactiveOnly silence and pointer responsiveness
      activeConfig = { ...activeConfig, ripplePointer: true };
      instance.update(activeConfig);
      env.resetDrawStats();

      assert.equal(env.flushNextRaf(40), true);
      assert.equal(env.drawStats.drawImage, 0, 'Expected interactiveOnly silence restored when ripplePointer is true');

      // pointermove recovers response
      for (let i = 0; i < 6; i += 1) {
        env.advanceTime(8);
        env.dispatchWindowEvent('pointermove', {
          target: msgBg,
          clientX: 200 + i * 6,
          clientY: 240,
        });
      }
      assert.equal(env.flushNextRaf(40), true);
      assert.ok(env.drawStats.drawImage > 0, 'Expected pointermove response recovered after ripplePointer: true');

      // pointerdown recovers response
      env.resetDrawStats();
      env.advanceTime(16);
      env.dispatchWindowEvent('pointerdown', {
        button: 0,
        target: msgBg,
        clientX: 280,
        clientY: 300,
      });
      assert.ok(env.drawStats.drawImage > 0, 'Expected pointerdown response recovered after ripplePointer: true');
      assert.ok(env.drawStats.prismDrawImage > 0);

      instance.destroy();
    }
  });

  it('settings-drawer.js defines ripplePointer toggle and conditionally collapses rippleInteractiveOnlyWrap', () => {
    const drawerSrc = readRepoFile('src/browser/settings-drawer.js');

    assert.match(drawerSrc, /buildToggle\(\s*'鼠标互动动效'\s*,[\s\S]*?'ripplePointer'\s*,\s*true\s*\)/);
    assert.match(drawerSrc, /var\s+ripplePointerOn\s*=\s*currentConfig\.ripplePointer\s*!==\s*false\s*;/);
    assert.match(
      drawerSrc,
      /setCollapseState\(\s*rippleInteractiveOnlyWrap\s*,\s*rippleInteractiveOnlyInner\s*,\s*rippleOn\s*&&\s*ripplePointerOn\s*\)/,
    );
  });
});
