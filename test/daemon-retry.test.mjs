import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { DEFAULT_CONFIG } from '../src/config/store.mjs';
import { buildInjectionBundle } from '../src/daemon/builder.mjs';
import { computeTargetRetryDelayMs, startDaemon } from '../src/daemon/index.mjs';

function createDomHarness({
  readyState = 'complete',
  hasHost = false,
  isTop = true,
  nowMs = 0,
} = {}) {
  const listeners = new Map();
  const observers = [];
  const timeouts = new Map();
  const intervals = new Map();
  const clearedTimeouts = [];
  const clearedIntervals = [];
  let nextTimerId = 1;
  let currentReadyState = readyState;
  let currentHasHost = hasHost;
  let currentNow = nowMs;

  function makeElement(tagName = 'div') {
    const attrs = new Map();
    const styles = new Map();
    const children = [];
    const el = {
      tagName: tagName.toUpperCase(),
      id: '',
      textContent: '',
      parentNode: null,
      get lastElementChild() {
        return children.length ? children[children.length - 1] : null;
      },
      hasAttribute(name) {
        return attrs.has(name);
      },
      getAttribute(name) {
        return attrs.has(name) ? attrs.get(name) : null;
      },
      setAttribute(name, value) {
        attrs.set(name, String(value));
      },
      removeAttribute(name) {
        attrs.delete(name);
      },
      appendChild(child) {
        child.parentNode = el;
        children.push(child);
        return child;
      },
      removeChild(child) {
        const idx = children.indexOf(child);
        if (idx !== -1) children.splice(idx, 1);
        child.parentNode = null;
        return child;
      },
      getClientRects() {
        return [];
      },
      getBoundingClientRect() {
        return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
      },
      style: {
        setProperty(k, v) {
          styles.set(k, String(v));
        },
        removeProperty(k) {
          styles.delete(k);
        },
      },
    };
    return el;
  }

  const rootEl = makeElement('html');
  const headEl = makeElement('head');
  const bodyEl = makeElement('body');
  const hostEl = makeElement('div');
  const topMarker = {};
  const selfMarker = isTop ? topMarker : {};

  class MockMutationObserver {
    constructor(cb) {
      this._cb = cb;
      this.active = false;
      this.disconnected = false;
      observers.push(this);
    }
    observe() {
      this.active = true;
    }
    disconnect() {
      this.active = false;
      this.disconnected = true;
    }
    trigger(records = []) {
      if (this.active) {
        this._cb(records, this);
      }
    }
  }

  const documentObj = {
    get readyState() {
      return currentReadyState;
    },
    documentElement: rootEl,
    head: headEl,
    body: bodyEl,
    adoptedStyleSheets: [],
    createElement(tag) {
      return makeElement(tag);
    },
    getElementById() {
      return null;
    },
    querySelector(selector) {
      if (currentHasHost && selector.includes('.agy-shell')) {
        return hostEl;
      }
      return null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener(type, fn) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type, fn) {
      const set = listeners.get(type);
      if (set) set.delete(fn);
    },
  };

  const windowObj = {
    self: selfMarker,
    top: topMarker,
    addEventListener() {},
    removeEventListener() {},
  };

  const context = {
    window: windowObj,
    document: documentObj,
    MutationObserver: MockMutationObserver,
    performance: {
      now() {
        return currentNow;
      },
    },
    getComputedStyle() {
      return {
        getPropertyValue() {
          return '';
        },
      };
    },
    requestAnimationFrame() {
      return 0;
    },
    cancelAnimationFrame() {},
    setTimeout(fn, delay) {
      const id = nextTimerId++;
      timeouts.set(id, { fn, delay });
      return id;
    },
    clearTimeout(id) {
      if (timeouts.has(id)) {
        timeouts.delete(id);
        clearedTimeouts.push(id);
      }
    },
    setInterval(fn, delay) {
      const id = nextTimerId++;
      intervals.set(id, { fn, delay });
      return id;
    },
    clearInterval(id) {
      if (intervals.has(id)) {
        intervals.delete(id);
        clearedIntervals.push(id);
      }
    },
    console: {
      warn() {},
      log() {},
      error() {},
    },
    Object,
    Array,
    Number,
    String,
    Boolean,
    Math,
    JSON,
    Promise,
    RegExp,
    Error,
    isFinite,
    parseInt,
  };
  windowObj.window = windowObj;

  return {
    context,
    window: windowObj,
    document: documentObj,
    observers,
    timeouts,
    intervals,
    clearedTimeouts,
    clearedIntervals,
    setReadyState(next) {
      currentReadyState = next;
    },
    setHasHost(next) {
      currentHasHost = next;
    },
    setNow(next) {
      currentNow = next;
    },
    getListeners(type) {
      return listeners.get(type) ? [...listeners.get(type)] : [];
    },
    dispatchDOMContentLoaded() {
      for (const fn of this.getListeners('DOMContentLoaded')) {
        fn({ type: 'DOMContentLoaded' });
      }
    },
  };
}

function encodeWsText(text) {
  const payload = Buffer.from(text, 'utf8');
  let header;
  if (payload.length < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = payload.length;
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  return Buffer.concat([header, payload]);
}

function createMockCdpServer({ targets, onCommand }) {
  const openSockets = new Set();
  const browserSockets = new Set();
  const targetSockets = new Map();

  const server = http.createServer((req, res) => {
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    if (req.url === '/json/version') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          Browser: 'MockAntigravity/1.0',
          webSocketDebuggerUrl: `ws://127.0.0.1:${port}/devtools/browser/1`,
        }),
      );
      return;
    }
    if (req.url === '/json/list') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify(
          targets.map((t) => ({
            ...t,
            type: t.type || 'page',
            webSocketDebuggerUrl: `ws://127.0.0.1:${port}/devtools/page/${t.id}`,
          })),
        ),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.on('upgrade', (req, socket, head) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto
      .createHash('sha1')
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '',
        '',
      ].join('\r\n'),
    );

    openSockets.add(socket);
    const reqUrl = req.url || '';
    const isBrowser = reqUrl.startsWith('/devtools/browser/');
    const targetId = reqUrl.startsWith('/devtools/page/')
      ? reqUrl.slice('/devtools/page/'.length)
      : null;

    if (isBrowser) browserSockets.add(socket);
    if (targetId) targetSockets.set(targetId, socket);

    let buffer = head && head.length ? Buffer.from(head) : Buffer.alloc(0);
    let fragmentedChunks = [];

    const dispatchMessage = (msg) => {
      if (typeof msg.id !== 'number') return;
      Promise.resolve()
        .then(() =>
          onCommand({
            isBrowser,
            targetId,
            method: msg.method,
            params: msg.params || {},
          }),
        )
        .then((res) => {
          if (!socket.destroyed) {
            socket.write(encodeWsText(JSON.stringify({ id: msg.id, result: res ?? {} })));
          }
        })
        .catch((err) => {
          if (!socket.destroyed) {
            socket.write(
              encodeWsText(
                JSON.stringify({
                  id: msg.id,
                  error: { code: -32000, message: err?.message || String(err) },
                }),
              ),
            );
          }
        });
    };

    const drainBuffer = () => {
      while (buffer.length >= 2) {
        const b0 = buffer[0];
        const b1 = buffer[1];
        const fin = (b0 & 0x80) !== 0;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let payloadLen = b1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (buffer.length < 4) break;
          payloadLen = buffer.readUInt16BE(2);
          offset = 4;
        } else if (payloadLen === 127) {
          if (buffer.length < 10) break;
          payloadLen = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }

        let maskKey = null;
        if (masked) {
          if (buffer.length < offset + 4) break;
          maskKey = buffer.subarray(offset, offset + 4);
          offset += 4;
        }

        if (buffer.length < offset + payloadLen) break;

        const payload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
        buffer = buffer.subarray(offset + payloadLen);

        if (masked && maskKey) {
          for (let i = 0; i < payload.length; i += 1) {
            payload[i] ^= maskKey[i & 3];
          }
        }

        if (opcode === 0x8) {
          try {
            socket.end(Buffer.from([0x88, 0x00]));
          } catch {}
          return;
        }

        if (opcode === 0x9) {
          const pongHeader = Buffer.from([0x8a, payload.length]);
          socket.write(Buffer.concat([pongHeader, payload]));
          continue;
        }

        if (opcode === 0x1 || opcode === 0x0) {
          fragmentedChunks.push(payload);
          if (!fin) continue;
          const text = Buffer.concat(fragmentedChunks).toString('utf8');
          fragmentedChunks = [];

          let msg;
          try {
            msg = JSON.parse(text);
          } catch {
            continue;
          }
          dispatchMessage(msg);
        }
      }
    };

    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      drainBuffer();
    });
    if (buffer.length > 0) drainBuffer();

    socket.on('close', () => {
      openSockets.delete(socket);
      browserSockets.delete(socket);
      if (targetId && targetSockets.get(targetId) === socket) {
        targetSockets.delete(targetId);
      }
    });
    socket.on('error', () => {});
  });

  return {
    async start() {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const addr = server.address();
      return addr.port;
    },
    emitBrowserEvent(method, params) {
      const frame = encodeWsText(JSON.stringify({ method, params }));
      for (const s of browserSockets) {
        if (!s.destroyed) s.write(frame);
      }
    },
    emitTargetEvent(targetId, method, params) {
      const s = targetSockets.get(targetId);
      if (s && !s.destroyed) {
        s.write(encodeWsText(JSON.stringify({ method, params })));
      }
    },
    async close() {
      for (const s of openSockets) {
        try {
          s.destroy();
        } catch {}
      }
      openSockets.clear();
      browserSockets.clear();
      targetSockets.clear();
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

function waitForCondition(predicate, timeoutMs = 6000, stepMs = 40) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      try {
        const val = predicate();
        if (val) {
          resolve(val);
          return;
        }
      } catch (err) {
        reject(err);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        reject(new Error(`Timed out after ${timeoutMs}ms waiting for condition`));
        return;
      }
      const timer = setTimeout(check, stepMs);
      if (typeof timer.unref === 'function') timer.unref();
    };
    check();
  });
}

describe('computeTargetRetryDelayMs', () => {
  it('applies transient backoff ladder and cap for defer, error, and aborted', () => {
    for (const status of ['defer', 'error', 'aborted']) {
      assert.equal(computeTargetRetryDelayMs(status, 1), 3000);
      assert.equal(computeTargetRetryDelayMs(status, 2), 6000);
      assert.equal(computeTargetRetryDelayMs(status, 3), 12000);
      assert.equal(computeTargetRetryDelayMs(status, 4), 30000);
      assert.equal(computeTargetRetryDelayMs(status, 5), 30000);
      assert.equal(computeTargetRetryDelayMs(status, 99), 30000);
    }
  });

  it('applies skipped backoff ladder and cap for skipped-non-host and skipped-non-top', () => {
    for (const status of ['skipped-non-host', 'skipped-non-top']) {
      assert.equal(computeTargetRetryDelayMs(status, 1), 5000);
      assert.equal(computeTargetRetryDelayMs(status, 2), 10000);
      assert.equal(computeTargetRetryDelayMs(status, 3), 20000);
      assert.equal(computeTargetRetryDelayMs(status, 4), 30000);
      assert.equal(computeTargetRetryDelayMs(status, 5), 60000);
      assert.equal(computeTargetRetryDelayMs(status, 8), 60000);
    }
  });
});

describe('browser runtime deferred boot', () => {
  const bundle = buildInjectionBundle(DEFAULT_CONFIG);

  it('defers when readyState is loading and auto-mounts on DOMContentLoaded once host appears', () => {
    const harness = createDomHarness({ readyState: 'loading', hasHost: false, nowMs: 100 });
    const result = vm.runInNewContext(bundle.expression, harness.context);

    assert.equal(result.status, 'defer');
    assert.equal(harness.window.__agyGuise, undefined);
    assert.ok(harness.window.__agyGuisePendingBoot);
    assert.equal(harness.getListeners('DOMContentLoaded').length, 1);
    assert.equal(harness.observers.length, 1);
    assert.equal(harness.intervals.size, 1);
    assert.equal(harness.timeouts.size, 1);

    // Host mounts when DOM becomes interactive and host selector matches
    harness.setReadyState('interactive');
    harness.setHasHost(true);
    harness.dispatchDOMContentLoaded();

    assert.ok(harness.window.__agyGuise);
    assert.equal(harness.window.__agyGuise.codeHash, bundle.codeHash);
    assert.equal(harness.window.__agyGuisePendingBoot, undefined);
    assert.equal(harness.getListeners('DOMContentLoaded').length, 0);
    assert.equal(harness.observers[0].disconnected, true);
    assert.equal(harness.intervals.size, 0);
    assert.ok(harness.clearedIntervals.length >= 1);
    assert.ok(harness.clearedTimeouts.length >= 1);

    harness.window.__agyGuise.destroy();
  });

  it('returns skipped-non-host after 15000ms without host but still self-heals via MutationObserver', () => {
    const harness = createDomHarness({ readyState: 'complete', hasHost: false, nowMs: 15000 });
    const result = vm.runInNewContext(bundle.expression, harness.context);

    assert.equal(result.status, 'skipped-non-host');
    assert.equal(harness.window.__agyGuise, undefined);
    assert.ok(harness.window.__agyGuisePendingBoot);
    assert.equal(harness.observers.length, 1);

    harness.setHasHost(true);
    harness.observers[0].trigger();

    assert.ok(harness.window.__agyGuise);
    assert.equal(harness.window.__agyGuisePendingBoot, undefined);
    assert.equal(harness.observers[0].disconnected, true);
    assert.equal(harness.intervals.size, 0);

    harness.window.__agyGuise.destroy();
  });

  it('immediately skips non-top windows without scheduling pending boot', () => {
    const harness = createDomHarness({ readyState: 'loading', hasHost: false, isTop: false });
    const result = vm.runInNewContext(bundle.expression, harness.context);

    assert.equal(result.status, 'skipped-non-top');
    assert.equal(harness.window.__agyGuise, undefined);
    assert.equal(harness.window.__agyGuisePendingBoot, undefined);
    assert.equal(harness.getListeners('DOMContentLoaded').length, 0);
    assert.equal(harness.observers.length, 0);
    assert.equal(harness.intervals.size, 0);
    assert.equal(harness.timeouts.size, 0);
  });

  it('destroy() cleans up both mounted runtime and any pending boot handles', () => {
    const harness = createDomHarness({ readyState: 'complete', hasHost: true, nowMs: 100 });
    const initial = vm.runInNewContext(bundle.expression, harness.context);
    assert.equal(initial.status, 'injected');
    assert.ok(harness.window.__agyGuise);

    // Simulate a subsequent page-load race entering deferred state while __agyGuise still exists
    harness.setReadyState('loading');
    harness.setHasHost(false);
    const second = vm.runInNewContext(bundle.expression, harness.context);
    assert.equal(second.status, 'defer');
    assert.ok(harness.window.__agyGuisePendingBoot);
    assert.equal(harness.intervals.size, 1);

    harness.window.__agyGuise.destroy();

    assert.equal(harness.window.__agyGuise, undefined);
    assert.equal(harness.window.__agyGuisePendingBoot, undefined);
    assert.equal(harness.getListeners('DOMContentLoaded').length, 0);
    assert.equal(harness.observers[0].disconnected, true);
    assert.equal(harness.intervals.size, 0);
    assert.equal(harness.timeouts.size, 0);
  });
});

describe('startDaemon retry and recovery', () => {
  it('closes skipped-non-host session, enters backoff, and immediately retries on title change', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-retry-title-'));
    const targets = [
      {
        id: 'target-main',
        title: 'Antigravity (loading)',
        url: 'http://127.0.0.1/workbench.html',
      },
    ];
    let evalCount = 0;
    let shouldInject = false;
    const logs = [];

    const mockServer = createMockCdpServer({
      targets,
      onCommand({ method }) {
        if (method === 'Page.addScriptToEvaluateOnNewDocument') {
          return { identifier: 'script-1' };
        }
        if (method === 'Runtime.evaluate') {
          evalCount += 1;
          return {
            result: {
              type: 'object',
              value: shouldInject
                ? { status: 'injected', codeHash: 'mock' }
                : { status: 'skipped-non-host' },
            },
          };
        }
        return {};
      },
    });

    let daemon = null;
    try {
      const port = await mockServer.start();
      const portFilePath = path.join(tmpDir, 'DevToolsActivePort');
      fs.writeFileSync(portFilePath, `${port}\n/devtools/browser/1\n`, 'utf8');

      daemon = await startDaemon({
        configDir: tmpDir,
        portFilePath,
        handleSignals: false,
        logger: {
          info: (msg) => logs.push({ level: 'info', msg }),
          warn: (msg) => logs.push({ level: 'warn', msg }),
          error: (msg) => logs.push({ level: 'error', msg }),
        },
      });

      const firstState = daemon.getState();
      assert.equal(evalCount, 1);
      assert.deepEqual(firstState.connectedTargets, []);
      assert.deepEqual(firstState.ignoredTargets, ['target-main']);
      assert.equal(firstState.retryingTargets.length, 1);
      assert.equal(firstState.retryingTargets[0].status, 'skipped-non-host');
      assert.equal(firstState.retryingTargets[0].attempts, 1);
      assert.ok(logs.some((l) => l.level === 'warn' && l.msg.includes('skipped-non-host')));

      // Update title and emit Target.targetInfoChanged -> clears backoff and retries immediately
      shouldInject = true;
      targets[0].title = 'Antigravity';
      mockServer.emitBrowserEvent('Target.targetInfoChanged', {
        targetInfo: {
          targetId: 'target-main',
          title: 'Antigravity',
          url: targets[0].url,
        },
      });

      await waitForCondition(
        () =>
          daemon.getState().connectedTargets.includes('target-main') &&
          logs.some((l) => l.level === 'info' && l.msg.includes('target-main')),
      );

      const recoveredState = daemon.getState();
      assert.deepEqual(recoveredState.connectedTargets, ['target-main']);
      assert.deepEqual(recoveredState.ignoredTargets, []);
      assert.deepEqual(recoveredState.retryingTargets, []);
      assert.ok(evalCount >= 2);
      assert.ok(logs.some((l) => l.level === 'info' && l.msg.includes('target-main')));
    } finally {
      if (daemon) await daemon.stop();
      await mockServer.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('does not hold dead session after defer limit or error and recovers when backoff expires', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-retry-backoff-'));
    const targets = [
      {
        id: 'target-defer',
        title: 'Antigravity',
        url: 'http://127.0.0.1/defer.html',
      },
      {
        id: 'target-err',
        title: 'Antigravity',
        url: 'http://127.0.0.1/err.html',
      },
    ];
    const evalCounts = { 'target-defer': 0, 'target-err': 0 };
    let recoverNow = false;
    const logs = [];

    const mockServer = createMockCdpServer({
      targets,
      onCommand({ targetId, method }) {
        if (method === 'Page.addScriptToEvaluateOnNewDocument') {
          return { identifier: `script-${targetId}` };
        }
        if (method === 'Runtime.evaluate') {
          evalCounts[targetId] = (evalCounts[targetId] || 0) + 1;
          if (recoverNow) {
            return { result: { type: 'object', value: { status: 'injected', codeHash: 'mock' } } };
          }
          if (targetId === 'target-defer') {
            return { result: { type: 'object', value: { status: 'defer' } } };
          }
          return { exceptionDetails: { text: 'ReferenceError: window not ready' } };
        }
        return {};
      },
    });

    let daemon = null;
    try {
      const port = await mockServer.start();
      const portFilePath = path.join(tmpDir, 'DevToolsActivePort');
      fs.writeFileSync(portFilePath, `${port}\n/devtools/browser/1\n`, 'utf8');

      daemon = await startDaemon({
        configDir: tmpDir,
        portFilePath,
        handleSignals: false,
        logger: {
          info: (msg) => logs.push({ level: 'info', msg }),
          warn: (msg) => logs.push({ level: 'warn', msg }),
          error: (msg) => logs.push({ level: 'error', msg }),
        },
      });

      // DEFER_MAX_RETRIES = 8 -> 1 initial + 8 retries = 9 evaluations before closing session
      assert.equal(evalCounts['target-defer'], 9);
      assert.equal(evalCounts['target-err'], 1);

      const initialState = daemon.getState();
      assert.deepEqual(initialState.connectedTargets, []);
      assert.equal(initialState.retryingTargets.length, 2);
      const deferEntry = initialState.retryingTargets.find((r) => r.id === 'target-defer');
      const errEntry = initialState.retryingTargets.find((r) => r.id === 'target-err');
      assert.equal(deferEntry?.status, 'defer');
      assert.equal(errEntry?.status, 'error');
      assert.ok(logs.some((l) => l.level === 'warn' && l.msg.includes('target-err') && l.msg.includes('ReferenceError')));

      // Allow injection on next attempt; wait for 3000ms backoff + 4000ms poll cycle
      recoverNow = true;
      await waitForCondition(
        () =>
          daemon.getState().connectedTargets.length === 2 &&
          logs.filter((l) => l.level === 'info').length >= 2,
        10000,
        50,
      );

      const recovered = daemon.getState();
      assert.deepEqual(recovered.connectedTargets.sort(), ['target-defer', 'target-err']);
      assert.deepEqual(recovered.retryingTargets, []);
      assert.deepEqual(recovered.ignoredTargets, []);
      assert.ok(evalCounts['target-defer'] >= 10);
      assert.ok(evalCounts['target-err'] >= 2);
    } finally {
      if (daemon) await daemon.stop();
      await mockServer.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('re-injects on Page.loadEventFired when window.__agyGuise is absent', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-load-reinject-'));
    const targets = [
      {
        id: 'target-reload',
        title: 'Antigravity',
        url: 'http://127.0.0.1/reload.html',
      },
    ];
    let bundleEvalCount = 0;
    let checkCount = 0;
    const logs = [];

    const mockServer = createMockCdpServer({
      targets,
      onCommand({ method, params }) {
        if (method === 'Page.addScriptToEvaluateOnNewDocument') {
          return { identifier: 'script-reload' };
        }
        if (method === 'Runtime.evaluate') {
          if (
            typeof params.expression === 'string' &&
            params.expression.trim() === 'Boolean(typeof window !== "undefined" && window.__agyGuise)'
          ) {
            checkCount += 1;
            return { result: { type: 'boolean', value: false } };
          }
          bundleEvalCount += 1;
          return { result: { type: 'object', value: { status: 'injected', codeHash: 'mock' } } };
        }
        return {};
      },
    });

    let daemon = null;
    try {
      const port = await mockServer.start();
      const portFilePath = path.join(tmpDir, 'DevToolsActivePort');
      fs.writeFileSync(portFilePath, `${port}\n/devtools/browser/1\n`, 'utf8');

      daemon = await startDaemon({
        configDir: tmpDir,
        portFilePath,
        handleSignals: false,
        logger: {
          info: (msg) => logs.push({ level: 'info', msg }),
          warn: (msg) => logs.push({ level: 'warn', msg }),
          error: (msg) => logs.push({ level: 'error', msg }),
        },
      });

      assert.equal(bundleEvalCount, 1);
      mockServer.emitTargetEvent('target-reload', 'Page.loadEventFired', {});

      await waitForCondition(
        () =>
          bundleEvalCount >= 2 &&
          logs.some((l) => l.level === 'info' && l.msg.includes('after load')),
        3000,
        30,
      );
      assert.equal(checkCount, 1);
      assert.equal(bundleEvalCount, 2);
      assert.deepEqual(daemon.getState().connectedTargets, ['target-reload']);
      assert.ok(logs.some((l) => l.level === 'info' && l.msg.includes('after load')));
    } finally {
      if (daemon) await daemon.stop();
      await mockServer.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
