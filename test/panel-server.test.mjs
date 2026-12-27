import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONFIG, sanitizeConfig } from '../src/config/store.mjs';
import { HOST_PRELOAD, startPanelServer } from '../src/panel/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const INDEX_HTML_PATH = path.join(ROOT_DIR, 'sidecars', 'daemon', 'ui', 'index.html');

function requestPanel(port, { method = 'GET', reqPath = '/', headers = {}, body = undefined } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode, headers: res.headers, text });
        });
      },
    );
    req.on('error', reject);
    if (body !== undefined) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

function postJson(port, reqPath, payload, { uiToken, headers = {} } = {}) {
  const mergedHeaders = {
    'Content-Type': 'application/json',
    ...(uiToken ? { 'X-Sidecar-Token': uiToken } : {}),
    ...headers,
  };
  return requestPanel(port, {
    method: 'POST',
    reqPath,
    headers: mergedHeaders,
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
}

describe('Panel HTTP server', () => {
  const servers = [];

  afterEach(async () => {
    while (servers.length > 0) {
      const srv = servers.pop();
      await new Promise((resolve) => srv.close(resolve));
    }
  });

  function createMockActions(initial = {}) {
    let config = sanitizeConfig({ ...DEFAULT_CONFIG, ...initial });
    let updateState = {
      currentVersion: '0.2.0',
      status: 'idle',
      latestVersion: '',
      tag: '',
      hasUpdate: false,
      releaseUrl: '',
      releaseNotes: '',
      checkedAt: 0,
      installedVersion: '',
      error: '',
    };
    const calls = {
      readConfig: 0,
      writeConfig: [],
      resetConfig: 0,
      onConfigUpdated: [],
      triggerMascotAction: [],
      getUpdateState: 0,
      checkUpdate: [],
      applyUpdate: 0,
    };
    return {
      calls,
      getConfig: () => config,
      actions: {
        readConfig: async () => {
          calls.readConfig += 1;
          return config;
        },
        writeConfig: async (patch) => {
          calls.writeConfig.push(patch);
          config = sanitizeConfig({ ...config, ...patch });
          return config;
        },
        resetConfig: async () => {
          calls.resetConfig += 1;
          config = sanitizeConfig(DEFAULT_CONFIG);
          return config;
        },
        getRuntimeState: () => ({
          connected: true,
          port: 9222,
          targetCount: 1,
          targets: [{ id: 'target-1', title: 'Antigravity' }],
        }),
        onConfigUpdated: async (next) => {
          calls.onConfigUpdated.push(next);
        },
        triggerMascotAction: async (action) => {
          calls.triggerMascotAction.push(action);
          return { ok: true, triggered: 1, reason: null };
        },
        getUpdateState: async () => {
          calls.getUpdateState += 1;
          return updateState;
        },
        checkUpdate: async (opts) => {
          calls.checkUpdate.push(opts);
          updateState = {
            ...updateState,
            status: 'available',
            latestVersion: '0.3.0',
            tag: 'v0.3.0',
            hasUpdate: true,
            releaseUrl: 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.3.0',
            checkedAt: 1700000000000,
          };
          return updateState;
        },
        applyUpdate: async () => {
          calls.applyUpdate += 1;
          updateState = {
            ...updateState,
            status: 'restarting',
            installedVersion: '0.3.0',
          };
          return { ok: true, state: updateState };
        },
      },
    };
  }

  it('serves static assets with security headers, authenticates mutations, validates payloads, and enforces origin', async () => {
    const mock = createMockActions();
    const uiToken = 'test-ui-token';
    const server = await startPanelServer({
      port: 0,
      preview: false,
      uiToken,
      actions: mock.actions,
    });
    servers.push(server);
    const { port } = server.address();

    // 1. Static assets: /preload.js, /logo.svg, and / (when index.html exists)
    const preloadRes = await requestPanel(port, { reqPath: '/preload.js' });
    assert.equal(preloadRes.status, 200);
    assert.equal(preloadRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(preloadRes.headers['cache-control'], 'no-store');
    assert.match(preloadRes.headers['content-type'], /^application\/javascript/);
    assert.equal(preloadRes.text, HOST_PRELOAD);

    const logoRes = await requestPanel(port, { reqPath: '/logo.svg' });
    assert.equal(logoRes.status, 200);
    assert.equal(logoRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(logoRes.headers['cache-control'], 'no-store');
    assert.match(logoRes.headers['content-type'], /^image\/svg\+xml/);
    assert.ok(logoRes.text.includes('<svg'));

    if (fs.existsSync(INDEX_HTML_PATH)) {
      const indexRes = await requestPanel(port, { reqPath: '/' });
      assert.equal(indexRes.status, 200);
      assert.equal(indexRes.headers['x-content-type-options'], 'nosniff');
      assert.equal(indexRes.headers['cache-control'], 'no-store');
      assert.equal(
        indexRes.headers['content-security-policy'],
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'",
      );
    }

    // 2. GET /api/state
    const stateRes = await requestPanel(port, { reqPath: '/api/state' });
    assert.equal(stateRes.status, 200);
    const state = JSON.parse(stateRes.text);
    assert.equal(typeof state.version, 'string');
    assert.ok(state.version.length > 0);
    assert.equal(typeof state.csrfToken, 'string');
    assert.ok(state.csrfToken.length >= 16);
    assert.deepEqual(state.defaults, DEFAULT_CONFIG);
    assert.equal(state.config.theme, DEFAULT_CONFIG.theme);
    assert.equal(state.runtime.connected, true);
    assert.equal(state.runtime.port, 9222);
    assert.equal(state.runtime.targetCount, 1);
    assert.equal(state.update.currentVersion, '0.2.0');
    assert.equal(state.update.status, 'idle');
    assert.equal(mock.calls.getUpdateState, 1);

    const { csrfToken } = state;

    // 3. POST /api/config token and CSRF enforcement
    const missingTokenRes = await postJson(port, '/api/config', {
      csrfToken,
      patch: { theme: 'warm' },
    });
    assert.equal(missingTokenRes.status, 401);

    const wrongTokenRes = await postJson(
      port,
      '/api/config',
      { csrfToken, patch: { theme: 'warm' } },
      { uiToken: 'wrong-token' },
    );
    assert.equal(wrongTokenRes.status, 401);

    const missingCsrfRes = await postJson(
      port,
      '/api/config',
      { patch: { theme: 'warm' } },
      { uiToken },
    );
    assert.equal(missingCsrfRes.status, 403);

    const wrongCsrfRes = await postJson(
      port,
      '/api/config',
      { csrfToken: 'wrong-csrf', patch: { theme: 'warm' } },
      { uiToken },
    );
    assert.equal(wrongCsrfRes.status, 403);

    const okConfigRes = await postJson(
      port,
      '/api/config',
      { csrfToken, patch: { theme: 'warm', accent: 'iris' } },
      { uiToken },
    );
    assert.equal(okConfigRes.status, 200);
    const okConfigBody = JSON.parse(okConfigRes.text);
    assert.equal(okConfigBody.ok, true);
    assert.equal(okConfigBody.config.theme, 'warm');
    assert.equal(okConfigBody.config.accent, 'iris');
    assert.equal(mock.calls.writeConfig.length, 1);
    assert.equal(mock.calls.onConfigUpdated.length, 1);

    // 4. POST /api/reset
    const resetRes = await postJson(port, '/api/reset', { csrfToken }, { uiToken });
    assert.equal(resetRes.status, 200);
    const resetBody = JSON.parse(resetRes.text);
    assert.equal(resetBody.ok, true);
    assert.equal(resetBody.config.theme, DEFAULT_CONFIG.theme);
    assert.equal(mock.calls.resetConfig, 1);
    assert.equal(mock.calls.onConfigUpdated.length, 2);

    // 5. POST /api/import validation
    const malformedJsonRes = await postJson(port, '/api/import', '{bad-json', { uiToken });
    assert.equal(malformedJsonRes.status, 400);

    const invalidConfigArrayRes = await postJson(
      port,
      '/api/import',
      { csrfToken, config: ['not', 'an', 'object'] },
      { uiToken },
    );
    assert.equal(invalidConfigArrayRes.status, 400);

    const invalidConfigNullRes = await postJson(
      port,
      '/api/import',
      { csrfToken, config: null },
      { uiToken },
    );
    assert.equal(invalidConfigNullRes.status, 400);

    const validImportRes = await postJson(
      port,
      '/api/import',
      { csrfToken, config: { theme: 'light', chatFontScale: 112 } },
      { uiToken },
    );
    assert.equal(validImportRes.status, 200);
    const validImportBody = JSON.parse(validImportRes.text);
    assert.equal(validImportBody.ok, true);
    assert.equal(validImportBody.config.theme, 'light');
    assert.equal(validImportBody.config.chatFontScale, 112);
    assert.equal(mock.calls.writeConfig.length, 2);
    assert.equal(mock.calls.onConfigUpdated.length, 3);

    // 6. POST /api/mascot-action whitelist
    const okMascotRes = await postJson(
      port,
      '/api/mascot-action',
      { csrfToken, action: 'feedDonut' },
      { uiToken },
    );
    assert.equal(okMascotRes.status, 200);
    const okMascotBody = JSON.parse(okMascotRes.text);
    assert.equal(okMascotBody.ok, true);
    assert.equal(okMascotBody.triggered, 1);
    assert.deepEqual(mock.calls.triggerMascotAction, ['feedDonut']);

    const badMascotRes = await postJson(
      port,
      '/api/mascot-action',
      { csrfToken, action: 'unknownDance' },
      { uiToken },
    );
    assert.equal(badMascotRes.status, 400);

    // 7. Cross-origin Origin rejection
    const evilOriginGet = await requestPanel(port, {
      reqPath: '/api/state',
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(evilOriginGet.status, 403);

    const evilOriginPost = await postJson(
      port,
      '/api/config',
      { csrfToken, patch: { theme: 'obsidian' } },
      { uiToken, headers: { Origin: 'https://evil.example' } },
    );
    assert.equal(evilOriginPost.status, 403);

    // 8. Update endpoints auth, CSRF, and live action invocation
    const unauthCheckRes = await postJson(port, '/api/update/check', { csrfToken });
    assert.equal(unauthCheckRes.status, 401);

    const badCsrfCheckRes = await postJson(
      port,
      '/api/update/check',
      { csrfToken: 'wrong-csrf' },
      { uiToken },
    );
    assert.equal(badCsrfCheckRes.status, 403);

    const okCheckRes = await postJson(port, '/api/update/check', { csrfToken }, { uiToken });
    assert.equal(okCheckRes.status, 200);
    const okCheckBody = JSON.parse(okCheckRes.text);
    assert.equal(okCheckBody.ok, true);
    assert.equal(okCheckBody.update.status, 'available');
    assert.equal(okCheckBody.update.latestVersion, '0.3.0');
    assert.equal(mock.calls.checkUpdate.length, 1);
    assert.deepEqual(mock.calls.checkUpdate[0], { force: true });

    const unauthApplyRes = await postJson(port, '/api/update/apply', { csrfToken });
    assert.equal(unauthApplyRes.status, 401);

    const badCsrfApplyRes = await postJson(
      port,
      '/api/update/apply',
      { csrfToken: 'wrong-csrf' },
      { uiToken },
    );
    assert.equal(badCsrfApplyRes.status, 403);

    const okApplyRes = await postJson(port, '/api/update/apply', { csrfToken }, { uiToken });
    assert.equal(okApplyRes.status, 200);
    const okApplyBody = JSON.parse(okApplyRes.text);
    assert.equal(okApplyBody.ok, true);
    assert.equal(okApplyBody.error, '');
    assert.equal(okApplyBody.update.status, 'restarting');
    assert.equal(mock.calls.applyUpdate, 1);
  });

  it('returns 500 when applyUpdate action fails in live mode', async () => {
    const mock = createMockActions();
    const uiToken = 'test-ui-token';
    const server = await startPanelServer({
      port: 0,
      preview: false,
      uiToken,
      actions: {
        ...mock.actions,
        applyUpdate: async () => ({
          ok: false,
          error: 'checksum-mismatch',
          state: {
            currentVersion: '0.2.0',
            status: 'error',
            latestVersion: '0.3.0',
            tag: 'v0.3.0',
            hasUpdate: true,
            releaseUrl: '',
            releaseNotes: '',
            checkedAt: 1700000000000,
            installedVersion: '',
            error: 'checksum-mismatch',
          },
        }),
      },
    });
    servers.push(server);
    const { port } = server.address();
    const { csrfToken } = JSON.parse((await requestPanel(port, { reqPath: '/api/state' })).text);

    const failRes = await postJson(port, '/api/update/apply', { csrfToken }, { uiToken });
    assert.equal(failRes.status, 500);
    const failBody = JSON.parse(failRes.text);
    assert.equal(failBody.ok, false);
    assert.equal(failBody.error, 'checksum-mismatch');
    assert.equal(failBody.update.status, 'error');
  });

  it('supports preview mode purely in memory without calling disk persistence actions', async () => {
    const mock = createMockActions();
    const server = await startPanelServer({
      port: 0,
      preview: true,
      uiToken: '',
      actions: mock.actions,
    });
    servers.push(server);
    const { port } = server.address();

    if (fs.existsSync(INDEX_HTML_PATH)) {
      const indexRes = await requestPanel(port, { reqPath: '/' });
      assert.equal(indexRes.status, 200);
      assert.match(indexRes.headers['content-security-policy'], /frame-ancestors 'none'/);
    }

    const preloadRes = await requestPanel(port, { reqPath: '/preload.js' });
    assert.equal(preloadRes.status, 200);
    assert.equal(preloadRes.text, '');

    const initialState = JSON.parse((await requestPanel(port, { reqPath: '/api/state' })).text);
    assert.equal(initialState.preview, true);
    assert.equal(initialState.update.preview, true);
    assert.equal(initialState.update.status, 'idle');
    assert.equal(initialState.update.hasUpdate, false);
    const { csrfToken } = initialState;

    const patchRes = await postJson(port, '/api/config', {
      csrfToken,
      patch: { theme: 'warm', mascot: 'crab' },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(JSON.parse(patchRes.text).config.theme, 'warm');

    const afterPatchState = JSON.parse((await requestPanel(port, { reqPath: '/api/state' })).text);
    assert.equal(afterPatchState.config.theme, 'warm');
    assert.equal(afterPatchState.config.mascot, 'crab');

    const importRes = await postJson(port, '/api/import', {
      csrfToken,
      config: { theme: 'light', accent: 'amber' },
    });
    assert.equal(importRes.status, 200);
    assert.equal(JSON.parse(importRes.text).config.theme, 'light');
    assert.equal(JSON.parse(importRes.text).config.accent, 'amber');

    const resetRes = await postJson(port, '/api/reset', { csrfToken });
    assert.equal(resetRes.status, 200);
    assert.equal(JSON.parse(resetRes.text).config.theme, DEFAULT_CONFIG.theme);

    const mascotRes = await postJson(port, '/api/mascot-action', {
      csrfToken,
      action: 'feedDonut',
    });
    assert.equal(mascotRes.status, 200);
    assert.deepEqual(JSON.parse(mascotRes.text), { ok: true, triggered: 0, preview: true });

    const previewCheckRes = await postJson(port, '/api/update/check', { csrfToken });
    assert.equal(previewCheckRes.status, 200);
    const previewCheckBody = JSON.parse(previewCheckRes.text);
    assert.equal(previewCheckBody.ok, false);
    assert.equal(previewCheckBody.preview, true);
    assert.equal(previewCheckBody.error, 'PREVIEW_UNSUPPORTED');
    assert.equal(previewCheckBody.update.preview, true);

    const previewApplyRes = await postJson(port, '/api/update/apply', { csrfToken });
    assert.equal(previewApplyRes.status, 200);
    const previewApplyBody = JSON.parse(previewApplyRes.text);
    assert.equal(previewApplyBody.ok, false);
    assert.equal(previewApplyBody.preview, true);
    assert.equal(previewApplyBody.error, 'PREVIEW_UNSUPPORTED');
    assert.equal(previewApplyBody.update.preview, true);

    // Confirm no disk actions were invoked in preview mode
    assert.equal(mock.calls.readConfig, 0);
    assert.equal(mock.calls.writeConfig.length, 0);
    assert.equal(mock.calls.resetConfig, 0);
    assert.equal(mock.calls.onConfigUpdated.length, 0);
    assert.equal(mock.calls.triggerMascotAction.length, 0);
    assert.equal(mock.calls.getUpdateState, 0);
    assert.equal(mock.calls.checkUpdate.length, 0);
    assert.equal(mock.calls.applyUpdate, 0);
  });
});
