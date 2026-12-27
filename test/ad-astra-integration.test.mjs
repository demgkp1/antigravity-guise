import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { isEligibleTarget } from '../src/cdp/discovery.mjs';
import { DEFAULT_CONFIG, sanitizeConfig, stripBom } from '../src/config/store.mjs';
import {
  AD_ASTRA_TEARDOWN_EXPRESSION,
  DEFAULT_AD_ASTRA_CONFIG,
  buildAdAstraInjectionBundle,
  getAdAstraConfigPath,
  hasAdAstraArtifacts,
  readAdAstraConfig,
  readAdAstraRuntimeState,
  sanitizeAdAstraConfig,
  writeAdAstraConfig,
  writeAdAstraRuntimeState,
} from '../src/daemon/ad-astra-bridge.mjs';
import {
  detectStandaloneAdAstraConflict,
  installPlugin,
} from '../src/installer/plugin-manager.mjs';
import { startPanelServer } from '../src/panel/server.mjs';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..');

function withIsolatedAdAstraHome(fn) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-astra-'));
  const prevHome = process.env.AD_ASTRA_HOME;
  process.env.AD_ASTRA_HOME = tmpRoot;
  return Promise.resolve()
    .then(() => fn(tmpRoot))
    .finally(() => {
      if (prevHome === undefined) {
        delete process.env.AD_ASTRA_HOME;
      } else {
        process.env.AD_ASTRA_HOME = prevHome;
      }
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    });
}

function createMcpStdioClient(serverScriptPath, env) {
  const child = spawn(process.execPath, [serverScriptPath], {
    cwd: REPO_ROOT,
    env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let stdoutBuffer = '';
  let stderrText = '';
  const pending = new Map();

  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');

  child.stderr.on('data', (chunk) => {
    stderrText += chunk;
  });

  child.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk;
    let newlineIdx;
    while ((newlineIdx = stdoutBuffer.indexOf('\n')) !== -1) {
      const line = stdoutBuffer.slice(0, newlineIdx).trim();
      stdoutBuffer = stdoutBuffer.slice(newlineIdx + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      if (msg && msg.id !== undefined && pending.has(msg.id)) {
        const entry = pending.get(msg.id);
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.reject(new Error(`JSON-RPC error ${msg.error.code}: ${msg.error.message}`));
        } else {
          entry.resolve(msg.result);
        }
      }
    }
  });

  child.on('exit', (code, signal) => {
    for (const [id, entry] of pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(`MCP server exited before answering id=${id} (code=${code}, signal=${signal})`));
    }
    pending.clear();
  });

  function sendNotification(method, params) {
    const payload = params === undefined
      ? { jsonrpc: '2.0', method }
      : { jsonrpc: '2.0', method, params };
    child.stdin.write(`${JSON.stringify(payload)}\n`);
  }

  function request(id, method, params, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timed out waiting for MCP response to ${method} (id=${id})`));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  async function close() {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = new Promise((resolve) => {
      child.once('exit', () => resolve());
    });
    try {
      child.stdin.end();
    } catch {}
    const timeout = new Promise((resolve) => setTimeout(resolve, 1500));
    await Promise.race([exited, timeout]);
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 1000))]);
    }
  }

  return {
    request,
    sendNotification,
    close,
    getStderr: () => stderrText,
  };
}

describe('ad-astra-bridge', () => {
  it('confirms compiled vendor/ad-astra artifacts exist', () => {
    assert.equal(hasAdAstraArtifacts(REPO_ROOT), true);
  });

  it('reads defaults, increments revision while preserving unknown fields, and writes/reads runtime state in isolated AD_ASTRA_HOME', async () => {
    await withIsolatedAdAstraHome((astraHome) => {
      const initial = readAdAstraConfig();
      assert.equal(initial.enabled, DEFAULT_AD_ASTRA_CONFIG.enabled);
      assert.equal(initial.preset, DEFAULT_AD_ASTRA_CONFIG.preset);
      assert.equal(initial.revision, 1);
      assert.equal(initial.density, DEFAULT_AD_ASTRA_CONFIG.density);
      assert.equal(initial.locale, DEFAULT_AD_ASTRA_CONFIG.locale);

      const configPath = getAdAstraConfigPath(astraHome);
      fs.writeFileSync(
        configPath,
        JSON.stringify({
          ...initial,
          customFutureFlag: 'keep-me',
        }, null, 2),
        'utf8',
      );

      const updated = writeAdAstraConfig({ preset: 'lunar' });
      assert.equal(updated.preset, 'lunar');
      assert.equal(updated.revision, 2);

      const persisted = JSON.parse(stripBom(fs.readFileSync(configPath, 'utf8')));
      assert.equal(persisted.preset, 'lunar');
      assert.equal(persisted.revision, 2);
      assert.equal(persisted.customFutureFlag, 'keep-me');

      const writtenState = writeAdAstraRuntimeState({
        active: true,
        connectedTargets: 2,
        rootDir: REPO_ROOT,
      });
      assert.equal(writtenState.state.active, true);
      assert.equal(writtenState.state.connectedTargets, 2);
      assert.equal(writtenState.state.mode, 'cdp-guise');

      const readBack = readAdAstraRuntimeState();
      assert.equal(readBack.statePath, path.join(astraHome, 'state.json'));
      assert.equal(readBack.deployPath, path.join(astraHome, 'deploy.json'));
      assert.equal(readBack.state?.active, true);
      assert.equal(readBack.state?.connectedTargets, 2);
      assert.equal(readBack.deploy?.mode, 'cdp-guise');
      assert.equal(readBack.deploy?.connectedTargets, 2);
    });
  });

  it('builds a non-empty injection bundle with codeHash, __agyGuise cleanup, runtime style ID, and bootstrap payload', () => {
    const bundle = buildAdAstraInjectionBundle(
      { ...DEFAULT_AD_ASTRA_CONFIG, preset: 'lunar' },
      { rootDir: REPO_ROOT },
    );

    assert.equal(typeof bundle.code, 'string');
    assert.ok(bundle.code.length > 100);
    assert.match(bundle.codeHash, /^[0-9a-f]{12}$/);
    assert.match(bundle.code, /__agyGuise/);
    assert.match(bundle.code, /adastra-runtime-loader-style/);
    assert.match(bundle.code, /__AD_ASTRA_BOOTSTRAP__/);
  });

  it('executes AD_ASTRA_TEARDOWN_EXPRESSION in vm sandbox with disable before dispose, style removal, attribute cleanup, and global deletion', () => {
    const callOrder = [];
    const removedChildren = [];
    const styleProps = ['--astra-bg', '--astra-accent', '--keep-custom-prop'];
    const removedStyleProps = [];

    function createMockElement(initialAttrs, initialClasses) {
      const attrs = new Map(Object.entries(initialAttrs));
      const classes = [...initialClasses];
      const classList = {
        get length() {
          return classes.length;
        },
        remove(cls) {
          const idx = classes.indexOf(cls);
          if (idx !== -1) classes.splice(idx, 1);
        },
        contains(cls) {
          return classes.includes(cls);
        },
      };
      const classListProxy = new Proxy(classList, {
        get(target, prop, receiver) {
          if (typeof prop === 'string' && /^\d+$/.test(prop)) {
            return classes[Number(prop)];
          }
          return Reflect.get(target, prop, receiver);
        },
      });
      return {
        get attributes() {
          return Array.from(attrs.keys()).map((name) => ({ name }));
        },
        removeAttribute(name) {
          attrs.delete(name);
        },
        hasAttribute(name) {
          return attrs.has(name);
        },
        classList: classListProxy,
      };
    }

    const htmlEl = createMockElement(
      { 'data-astra-phase': 'lunar', 'adastra-mounted': '1', 'data-keep': 'yes' },
      ['adastra-root', 'keep-root'],
    );
    htmlEl.style = {
      get length() {
        return styleProps.length;
      },
      0: styleProps[0],
      1: styleProps[1],
      2: styleProps[2],
      removeProperty(prop) {
        removedStyleProps.push(prop);
        const idx = styleProps.indexOf(prop);
        if (idx !== -1) styleProps.splice(idx, 1);
      },
    };
    const bodyEl = createMockElement(
      { 'data-astra-density': 'standard', 'data-keep-body': '1' },
      ['adastra-body', 'keep-body'],
    );

    const loaderStyleEl = {
      id: 'adastra-runtime-loader-style',
      parentNode: {
        removeChild(node) {
          removedChildren.push(node.id);
          node.parentNode = null;
        },
      },
    };

    const windowObj = {
      __AD_ASTRA__: {
        disable() {
          callOrder.push('disable');
        },
      },
      __AD_ASTRA_DISPOSE__() {
        callOrder.push('dispose');
      },
      __AD_ASTRA_STYLE_OBSERVER__: {
        disconnected: false,
        disconnect() {
          this.disconnected = true;
        },
      },
      __AD_ASTRA_BOOTSTRAP__: { config: {} },
      __AD_ASTRA_ERRORS__: [],
      __AD_ASTRA_MANDATORY_UPDATE__: false,
      __ASTRA_ENGINE__: { active: true },
      __AD_ASTRA_EXTRA__: 'clean-me',
      keepGlobal: 'stay',
    };

    const context = vm.createContext({
      window: windowObj,
      document: {
        documentElement: htmlEl,
        body: bodyEl,
        getElementById(id) {
          return id === 'adastra-runtime-loader-style' ? loaderStyleEl : null;
        },
      },
    });

    const res = vm.runInContext(AD_ASTRA_TEARDOWN_EXPRESSION, context);
    assert.equal(res?.removed, true);
    assert.deepEqual(callOrder, ['disable', 'dispose']);
    assert.deepEqual(removedChildren, ['adastra-runtime-loader-style']);
    assert.equal(loaderStyleEl.parentNode, null);

    assert.equal(htmlEl.hasAttribute('data-astra-phase'), false);
    assert.equal(htmlEl.hasAttribute('adastra-mounted'), false);
    assert.equal(htmlEl.hasAttribute('data-keep'), true);
    assert.equal(bodyEl.hasAttribute('data-astra-density'), false);
    assert.equal(bodyEl.hasAttribute('data-keep-body'), true);

    assert.equal(htmlEl.classList.contains('adastra-root'), false);
    assert.equal(htmlEl.classList.contains('keep-root'), true);
    assert.equal(bodyEl.classList.contains('adastra-body'), false);
    assert.equal(bodyEl.classList.contains('keep-body'), true);

    assert.deepEqual(removedStyleProps, ['--astra-bg', '--astra-accent']);
    assert.deepEqual(styleProps, ['--keep-custom-prop']);

    assert.equal('__AD_ASTRA__' in windowObj, false);
    assert.equal('__AD_ASTRA_DISPOSE__' in windowObj, false);
    assert.equal('__AD_ASTRA_BOOTSTRAP__' in windowObj, false);
    assert.equal('__AD_ASTRA_STYLE_OBSERVER__' in windowObj, false);
    assert.equal('__ASTRA_ENGINE__' in windowObj, false);
    assert.equal('__AD_ASTRA_EXTRA__' in windowObj, false);
    assert.equal(windowObj.keepGlobal, 'stay');
  });
});

describe('mcp-studio server.mjs stdio MCP smoke test', () => {
  it('handles initialize, tools/list, and CDP-managed tool calls without ASAR errors', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-mcp-'));
    const astraHome = path.join(tmpRoot, 'ad-astra');
    const fakeHome = path.join(tmpRoot, 'home');
    const guiseDir = path.join(tmpRoot, 'guise-config');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(guiseDir, { recursive: true });
    fs.writeFileSync(
      path.join(guiseDir, 'config.json'),
      JSON.stringify({ engineMode: 'guise' }, null, 2),
      'utf8',
    );
    writeAdAstraRuntimeState({ active: true, connectedTargets: 2, rootDir: REPO_ROOT }, astraHome);

    const serverPath = path.join(REPO_ROOT, 'vendor', 'ad-astra', 'server.mjs');
    const client = createMcpStdioClient(serverPath, {
      ...process.env,
      AD_ASTRA_HOME: astraHome,
      AGY_GUISE_CONFIG_DIR: guiseDir,
      HOME: fakeHome,
      USERPROFILE: fakeHome,
    });

    try {
      const initResult = await client.request(1, 'initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'agy-guise-test', version: '1.0.0' },
      });
      assert.equal(initResult.serverInfo.name, 'ad-astra-studio');

      client.sendNotification('notifications/initialized');

      const toolsList = await client.request(2, 'tools/list', {});
      const toolNames = toolsList.tools.map((tool) => tool.name);
      assert.ok(toolNames.includes('open_flight_control'));
      assert.ok(toolNames.includes('ad_astra_get_status'));
      assert.ok(toolNames.includes('ad_astra_ensure_auto_inject'));
      assert.ok(toolNames.includes('ad_astra_check_updates'));

      const statusRes = await client.request(3, 'tools/call', {
        name: 'ad_astra_get_status',
        arguments: {},
      });
      assert.notEqual(statusRes.isError, true);
      assert.equal(statusRes.structuredContent.runtimeStatus.mode, 'cdp-guise');
      assert.equal(statusRes.structuredContent.runtimeStatus.injected, true);
      assert.equal(statusRes.structuredContent.runtimeStatus.needsRestart, false);
      assert.equal(statusRes.structuredContent.runtimeStatus.targetCount, 2);

      const injectRes = await client.request(4, 'tools/call', {
        name: 'ad_astra_ensure_auto_inject',
        arguments: {},
      });
      assert.notEqual(injectRes.isError, true);
      assert.equal(injectRes.structuredContent.mode, 'cdp-guise');
      assert.equal(injectRes.structuredContent.state, 'patched');
      assert.equal(injectRes.structuredContent.injected, true);
      assert.equal(injectRes.structuredContent.needsRestart, false);
      assert.equal(injectRes.structuredContent.guiseConfigSynced, true);

      const updatesRes = await client.request(5, 'tools/call', {
        name: 'ad_astra_check_updates',
        arguments: { channel: 'stable' },
      });
      assert.notEqual(updatesRes.isError, true);
      assert.equal(updatesRes.structuredContent.status, 'up_to_date');
      assert.equal(updatesRes.structuredContent.managedBy, 'agy-guise');
      assert.equal(updatesRes.structuredContent.canDirectInstall, false);

      assert.doesNotMatch(client.getStderr(), /asar/i);
    } finally {
      await client.close();
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe('plugin-manager Ad Astra conflict detection and sync manifest', () => {
  it('detects enabled standalone ad-astra-studio conflict and returns null when disabled or absent', () => {
    assert.deepEqual(
      detectStandaloneAdAstraConflict({
        plugins: {
          'ad-astra-studio': { enabled: true },
        },
      })?.pluginId,
      'ad-astra-studio',
    );
    assert.equal(
      detectStandaloneAdAstraConflict({
        plugins: {
          'ad-astra-studio': { enabled: false },
        },
      }),
      null,
    );
    assert.equal(detectStandaloneAdAstraConflict({ plugins: {} }), null);
    assert.equal(detectStandaloneAdAstraConflict(null), null);
  });

  it('syncs mcp_config.json, skills/ad-astra/SKILL.md, and vendor/ad-astra/* and handles conflict options', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-astra-pm-'));
    try {
      const geminiWarnDir = path.join(tmpRoot, 'warn-case', '.gemini');
      const warnConfigDir = path.join(geminiWarnDir, 'config');
      const warnConfigFile = path.join(warnConfigDir, 'config.json');
      fs.mkdirSync(warnConfigDir, { recursive: true });
      fs.writeFileSync(
        warnConfigFile,
        JSON.stringify({
          plugins: {
            'ad-astra-studio': { enabled: true, customProp: 'preserve' },
          },
        }, null, 2),
        'utf8',
      );

      const warningsLogged = [];
      const warnRes = await installPlugin({
        geminiDir: geminiWarnDir,
        sourceDir: REPO_ROOT,
        logger: {
          warn(msg) {
            warningsLogged.push(msg);
          },
        },
      });

      assert.equal(warnRes.ok, true);
      assert.equal(warnRes.disabledStandaloneAdAstra, undefined);
      assert.equal(warnRes.warnings?.length, 1);
      assert.equal(warningsLogged.length, 1);

      const warnConfigAfter = JSON.parse(stripBom(fs.readFileSync(warnConfigFile, 'utf8')));
      assert.equal(warnConfigAfter.plugins['agy-guise'].enabled, true);
      assert.equal(warnConfigAfter.plugins['ad-astra-studio'].enabled, true);

      for (const relPath of [
        'mcp_config.json',
        path.join('skills', 'ad-astra', 'SKILL.md'),
        path.join('vendor', 'ad-astra', 'overlay.js'),
        path.join('vendor', 'ad-astra', 'overlay.css'),
        path.join('vendor', 'ad-astra', 'server.mjs'),
        path.join('vendor', 'ad-astra', 'studio.html'),
      ]) {
        assert.equal(fs.existsSync(path.join(warnRes.targetDir, relPath)), true);
      }

      const geminiDisableDir = path.join(tmpRoot, 'disable-case', '.gemini');
      const disableConfigDir = path.join(geminiDisableDir, 'config');
      const disableConfigFile = path.join(disableConfigDir, 'config.json');
      fs.mkdirSync(disableConfigDir, { recursive: true });
      fs.writeFileSync(
        disableConfigFile,
        JSON.stringify({
          plugins: {
            'ad-astra-studio': { enabled: true, customProp: 'preserve' },
          },
        }, null, 2),
        'utf8',
      );

      const disableRes = await installPlugin({
        geminiDir: geminiDisableDir,
        sourceDir: REPO_ROOT,
        disableStandaloneAstra: true,
      });

      assert.equal(disableRes.ok, true);
      assert.equal(disableRes.disabledStandaloneAdAstra, true);
      assert.equal(disableRes.warnings, undefined);

      const disableConfigAfter = JSON.parse(stripBom(fs.readFileSync(disableConfigFile, 'utf8')));
      assert.equal(disableConfigAfter.plugins['agy-guise'].enabled, true);
      assert.deepEqual(disableConfigAfter.plugins['ad-astra-studio'], {
        enabled: false,
        customProp: 'preserve',
      });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});

function requestLocal(port, { method = 'GET', reqPath = '/', headers = {}, body = undefined } = {}) {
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
          const buffer = Buffer.concat(chunks);
          resolve({
            status: res.statusCode,
            headers: res.headers,
            buffer,
            text: buffer.toString('utf8'),
          });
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

function sendJsonRequest(port, method, reqPath, payload, { uiToken, headers = {} } = {}) {
  const mergedHeaders = {
    'Content-Type': 'application/json',
    ...(uiToken ? { 'X-Sidecar-Token': uiToken } : {}),
    ...headers,
  };
  return requestLocal(port, {
    method,
    reqPath,
    headers: mergedHeaders,
    body: payload === undefined ? undefined : typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
}

function createMockPanelActions(initialConfig = {}) {
  let config = sanitizeConfig({ ...DEFAULT_CONFIG, ...initialConfig });
  const updatedAdAstra = [];
  const updatedGuise = [];
  return {
    getConfig: () => config,
    updatedAdAstra,
    updatedGuise,
    actions: {
      readConfig: async () => config,
      writeConfig: async (patch) => {
        config = sanitizeConfig({ ...config, ...patch });
        return config;
      },
      resetConfig: async () => {
        config = sanitizeConfig(DEFAULT_CONFIG);
        return config;
      },
      getRuntimeState: () => ({
        connected: true,
        port: 9222,
        targetCount: 1,
        targets: [{ id: 'hub-1', title: 'Antigravity' }],
      }),
      onConfigUpdated: async (next) => {
        updatedGuise.push(next);
      },
      onAdAstraUpdated: async (next) => {
        updatedAdAstra.push(next);
      },
    },
  };
}

describe('Panel Server /ad-astra-studio/* and Ad Astra REST API', () => {
  it('serves /ad-astra-studio/* externalized assets with non-preview iframe-safe CSP headers, blocks traversal, and exposes full Ad Astra REST APIs', async () => {
    await withIsolatedAdAstraHome(async (astraHome) => {
      writeAdAstraRuntimeState({ active: true, connectedTargets: 1, rootDir: REPO_ROOT }, astraHome);

      const uiToken = 'ad-astra-panel-test-token';
      const mock = createMockPanelActions({ engineMode: 'guise' });
      const server = await startPanelServer({
        port: 0,
        preview: false,
        uiToken,
        actions: mock.actions,
      });

      try {
        const { port } = server.address();

        // 1. GET /ad-astra-studio/studio.html security headers & no inline <script> logic
        const studioRes = await requestLocal(port, { reqPath: '/ad-astra-studio/studio.html' });
        assert.equal(studioRes.status, 200);
        assert.match(studioRes.headers['content-type'], /^text\/html/);
        assert.ok(studioRes.text.includes('<div id="root">'));
        assert.equal(studioRes.headers['x-frame-options'], undefined);
        const studioCsp = studioRes.headers['content-security-policy'] || '';
        assert.equal(
          studioCsp.includes('frame-ancestors'),
          false,
          `expected non-preview CSP to omit frame-ancestors so Aux Pane can embed iframe: ${studioCsp}`,
        );
        assert.ok(studioCsp.includes("script-src 'self'"), `expected script-src 'self' in CSP: ${studioCsp}`);
        assert.ok(studioCsp.includes("font-src 'self' data:"), `expected font-src 'self' data: in CSP: ${studioCsp}`);

        const scriptTags = [...studioRes.text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
        assert.ok(scriptTags.length >= 1, 'expected at least one external <script> tag');
        let moduleJsSrc = '';
        for (const [, attrs, inner] of scriptTags) {
          assert.equal(inner.trim(), '', 'studio.html must not contain inline <script> logic');
          assert.match(attrs, /\bsrc=["']\/ad-astra-studio\/assets\/[^"']+\.js["']/i);
          if (/\btype=["']module["']/i.test(attrs)) {
            const m = /\bsrc=["'](\/ad-astra-studio\/assets\/[^"']+\.js)["']/i.exec(attrs);
            if (m) moduleJsSrc = m[1];
          }
        }
        assert.ok(moduleJsSrc, 'expected <script type="module" src="/ad-astra-studio/assets/...">');

        const cssLinkMatch = /<link\b[^>]*\bhref=["'](\/ad-astra-studio\/assets\/[^"']+\.css)["'][^>]*>/i.exec(
          studioRes.text,
        );
        assert.ok(cssLinkMatch, 'expected external stylesheet link in studio.html');
        const cssHref = cssLinkMatch[1];

        // 2. Fetch external .js, .css, and .woff2 assets & verify MIME types
        const jsRes = await requestLocal(port, { reqPath: moduleJsSrc });
        assert.equal(jsRes.status, 200);
        assert.match(jsRes.headers['content-type'], /^application\/javascript/);
        assert.ok(jsRes.buffer.length > 0);

        const cssRes = await requestLocal(port, { reqPath: cssHref });
        assert.equal(cssRes.status, 200);
        assert.match(cssRes.headers['content-type'], /^text\/css/);
        assert.ok(cssRes.buffer.length > 0);

        const woff2Match =
          /url\((?:["'])?(\/ad-astra-studio\/assets\/[^)"']+\.woff2)(?:["'])?\)/i.exec(cssRes.text) ||
          /url\((?:["'])?(?:\.\/)?([^)"'/]+\.woff2)(?:["'])?\)/i.exec(cssRes.text);
        let woff2Path = woff2Match
          ? woff2Match[1].startsWith('/')
            ? woff2Match[1]
            : `/ad-astra-studio/assets/${woff2Match[1]}`
          : '';
        if (!woff2Path) {
          const assetsDir = path.join(REPO_ROOT, 'vendor', 'ad-astra', 'panel-studio', 'assets');
          const firstWoff2 = fs.readdirSync(assetsDir).find((name) => name.endsWith('.woff2'));
          assert.ok(firstWoff2, 'expected at least one .woff2 asset in panel-studio/assets');
          woff2Path = `/ad-astra-studio/assets/${firstWoff2}`;
        }

        const woff2Res = await requestLocal(port, { reqPath: woff2Path });
        assert.equal(woff2Res.status, 200);
        assert.match(woff2Res.headers['content-type'], /^font\/woff2/);
        assert.ok(woff2Res.buffer.length > 0);

        // 3. Reject path traversal attempts
        for (const badPath of [
          '/ad-astra-studio/%2e%2e/package.json',
          '/ad-astra-studio/%2e%2e/studio-core.mjs',
          '/ad-astra-studio/..%2fpackage.json',
        ]) {
          const traversalRes = await requestLocal(port, { reqPath: badPath });
          assert.ok(
            [400, 403, 404].includes(traversalRes.status),
            `expected 400/403/404 for ${badPath}, got ${traversalRes.status}`,
          );
        }

        // Acquire CSRF token from /api/state
        const stateRes = await requestLocal(port, { reqPath: '/api/state' });
        assert.equal(stateRes.status, 200);
        const { csrfToken } = JSON.parse(stateRes.text);
        assert.equal(typeof csrfToken, 'string');

        // 4. GET /api/ad-astra/snapshot
        const snapRes = await requestLocal(port, { reqPath: '/api/ad-astra/snapshot' });
        assert.equal(snapRes.status, 200);
        const snapBody = JSON.parse(snapRes.text);
        assert.equal(snapBody.ok, true);
        assert.ok(snapBody.config && typeof snapBody.config === 'object');
        assert.ok(Array.isArray(snapBody.presets));
        assert.equal(snapBody.presets.length, 6);
        assert.ok(snapBody.runtimeStatus && typeof snapBody.runtimeStatus === 'object');
        assert.ok('companions' in snapBody.runtimeStatus);
        assert.ok(Array.isArray(snapBody.runtimeStatus.companions));

        const initialRevision = snapBody.config.revision;

        // 5. PATCH /api/ad-astra/config -> preset: 'cathode' increments revision & persists
        const patchRes = await sendJsonRequest(
          port,
          'PATCH',
          '/api/ad-astra/config',
          { csrfToken, patch: { preset: 'cathode' } },
          { uiToken },
        );
        assert.equal(patchRes.status, 200);
        const patchBody = JSON.parse(patchRes.text);
        assert.equal(patchBody.ok, true);
        assert.equal(patchBody.config.preset, 'cathode');
        assert.equal(patchBody.config.revision, initialRevision + 1);

        const persistedConfig = JSON.parse(stripBom(fs.readFileSync(getAdAstraConfigPath(astraHome), 'utf8')));
        assert.equal(persistedConfig.preset, 'cathode');
        assert.equal(persistedConfig.revision, initialRevision + 1);

        // 6. POST /api/ad-astra/action -> replay_boot, test_shockwave, reset_defaults
        const replayRes = await sendJsonRequest(
          port,
          'POST',
          '/api/ad-astra/action',
          { csrfToken, action: 'replay_boot' },
          { uiToken },
        );
        assert.equal(replayRes.status, 200);
        const replayBody = JSON.parse(replayRes.text);
        assert.equal(replayBody.ok, true);
        assert.equal(replayBody.action, 'replay_boot');
        assert.equal(replayBody.config.pendingCommand?.type, 'replay_boot');

        const shockwaveRes = await sendJsonRequest(
          port,
          'POST',
          '/api/ad-astra/action',
          { csrfToken, action: 'test_shockwave' },
          { uiToken },
        );
        assert.equal(shockwaveRes.status, 200);
        const shockwaveBody = JSON.parse(shockwaveRes.text);
        assert.equal(shockwaveBody.ok, true);
        assert.equal(shockwaveBody.action, 'test_shockwave');
        assert.equal(shockwaveBody.config.pendingCommand?.type, 'test_shockwave');

        const resetRes = await sendJsonRequest(
          port,
          'POST',
          '/api/ad-astra/action',
          { csrfToken, action: 'reset_defaults' },
          { uiToken },
        );
        assert.equal(resetRes.status, 200);
        const resetBody = JSON.parse(resetRes.text);
        assert.equal(resetBody.ok, true);
        assert.equal(resetBody.action, 'reset_defaults');
        assert.equal(resetBody.config.preset, 'lunar');
        assert.equal(resetBody.config.pendingCommand, null);

        // 7. POST /api/ad-astra/ensure-mount & POST /api/ad-astra/updates/check
        const ensureMountRes = await sendJsonRequest(
          port,
          'POST',
          '/api/ad-astra/ensure-mount',
          { csrfToken },
          { uiToken },
        );
        assert.equal(ensureMountRes.status, 200);
        const ensureMountBody = JSON.parse(ensureMountRes.text);
        assert.equal(ensureMountBody.ok, true);
        assert.equal(ensureMountBody.mode, 'cdp-guise');
        assert.equal(ensureMountBody.state, 'patched');
        assert.equal(ensureMountBody.injected, true);
        assert.equal(ensureMountBody.needsRestart, false);

        const updatesCheckRes = await sendJsonRequest(
          port,
          'POST',
          '/api/ad-astra/updates/check',
          { csrfToken, channel: 'stable' },
          { uiToken },
        );
        assert.equal(updatesCheckRes.status, 200);
        const updatesCheckBody = JSON.parse(updatesCheckRes.text);
        assert.equal(updatesCheckBody.ok, true);
        assert.equal(updatesCheckBody.status, 'up_to_date');
        assert.equal(updatesCheckBody.managedBy, 'agy-guise');
        assert.equal(updatesCheckBody.canDirectInstall, false);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });
  });

  it('sets X-Frame-Options SAMEORIGIN and CSP frame-ancestors self on /ad-astra-studio/studio.html in preview mode', async () => {
    await withIsolatedAdAstraHome(async () => {
      const mock = createMockPanelActions({ engineMode: 'ad-astra' });
      const server = await startPanelServer({
        port: 0,
        preview: true,
        actions: mock.actions,
      });

      try {
        const { port } = server.address();
        const studioRes = await requestLocal(port, { reqPath: '/ad-astra-studio/studio.html' });
        assert.equal(studioRes.status, 200);
        assert.match(studioRes.headers['content-type'], /^text\/html/);
        assert.equal(studioRes.headers['x-frame-options'], 'SAMEORIGIN');
        const studioCsp = studioRes.headers['content-security-policy'] || '';
        assert.ok(
          studioCsp.includes("frame-ancestors 'self'"),
          `expected frame-ancestors 'self' in preview CSP: ${studioCsp}`,
        );
        assert.ok(studioCsp.includes("script-src 'self'"), `expected script-src 'self' in preview CSP: ${studioCsp}`);
        assert.ok(studioCsp.includes("font-src 'self' data:"), `expected font-src 'self' data: in preview CSP: ${studioCsp}`);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });
  });

  it('auto-enables Ad Astra when switching engineMode from guise to ad-astra via PATCH /api/config', async () => {
    await withIsolatedAdAstraHome(async (astraHome) => {
      writeAdAstraConfig({ enabled: false }, getAdAstraConfigPath(astraHome));
      assert.equal(readAdAstraConfig(getAdAstraConfigPath(astraHome)).enabled, false);

      const uiToken = 'ad-astra-switch-token';
      const mock = createMockPanelActions({ engineMode: 'guise' });
      const server = await startPanelServer({
        port: 0,
        preview: false,
        uiToken,
        actions: mock.actions,
      });

      try {
        const { port } = server.address();
        const stateRes = await requestLocal(port, { reqPath: '/api/state' });
        assert.equal(stateRes.status, 200);
        const { csrfToken } = JSON.parse(stateRes.text);

        const switchRes = await sendJsonRequest(
          port,
          'PATCH',
          '/api/config',
          { csrfToken, patch: { engineMode: 'ad-astra' } },
          { uiToken },
        );
        assert.equal(switchRes.status, 200);
        const switchBody = JSON.parse(switchRes.text);
        assert.equal(switchBody.ok, true);
        assert.equal(switchBody.config.engineMode, 'ad-astra');

        const reloaded = readAdAstraConfig(getAdAstraConfigPath(astraHome));
        assert.equal(reloaded.enabled, true);

        const snapRes = await requestLocal(port, { reqPath: '/api/ad-astra/snapshot' });
        assert.equal(snapRes.status, 200);
        assert.equal(JSON.parse(snapRes.text).config.enabled, true);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });
  });
});

describe('Track A CDP fidelity and guard checks', () => {
  function createSandboxEnv({
    pathname = '/',
    readyState = 'complete',
    preloadMarkers = ['nativeStorage', 'agent', 'ide'],
    withHostOverride = false,
  } = {}) {
    const headChildren = [];
    const insertBeforeCalls = [];
    const listeners = [];
    const elementsById = new Map();

    const hostOverrideEl = withHostOverride
      ? { id: 'adastra-host-override', tagName: 'STYLE' }
      : null;
    if (hostOverrideEl) {
      headChildren.push(hostOverrideEl);
      elementsById.set(hostOverrideEl.id, hostOverrideEl);
    }

    const head = {
      children: headChildren,
      querySelector(selector) {
        if (selector === '#adastra-host-override') return hostOverrideEl;
        return null;
      },
      insertBefore(newNode, refNode) {
        insertBeforeCalls.push({ newNode, refNode });
        const idx = headChildren.indexOf(refNode);
        if (idx === -1) {
          headChildren.push(newNode);
        } else {
          headChildren.splice(idx, 0, newNode);
        }
        if (newNode.id) elementsById.set(newNode.id, newNode);
        return newNode;
      },
      appendChild(newNode) {
        headChildren.push(newNode);
        if (newNode.id) elementsById.set(newNode.id, newNode);
        return newNode;
      },
    };

    const documentObj = {
      readyState,
      head,
      documentElement: {
        dataset: {},
        style: { setProperty() {}, removeProperty() {} },
        setAttribute() {},
        removeAttribute() {},
        classList: { add() {}, remove() {}, contains: () => false },
      },
      body: {
        dataset: {},
        setAttribute() {},
        removeAttribute() {},
        classList: { add() {}, remove() {}, contains: () => false },
        appendChild() {},
      },
      getElementById(id) {
        return elementsById.get(id) || null;
      },
      createElement(tag) {
        const attrs = new Map();
        return {
          tagName: String(tag).toUpperCase(),
          id: '',
          dataset: {},
          textContent: '',
          setAttribute(k, v) {
            attrs.set(k, String(v));
          },
          getAttribute(k) {
            return attrs.get(k);
          },
        };
      },
      addEventListener(type, listener, opts) {
        listeners.push({ type, listener, opts });
      },
      removeEventListener(type, listener) {
        const idx = listeners.findIndex((item) => item.type === type && item.listener === listener);
        if (idx !== -1) listeners.splice(idx, 1);
      },
    };

    const locationObj = { pathname };
    const windowObj = {
      location: locationObj,
      document: documentObj,
    };
    windowObj.self = windowObj;
    windowObj.top = windowObj;
    windowObj.parent = windowObj;
    for (const marker of preloadMarkers) {
      windowObj[marker] = {};
    }

    const context = vm.createContext({
      window: windowObj,
      document: documentObj,
      location: locationObj,
      setTimeout: () => 0,
      clearTimeout: () => {},
      setInterval: () => 0,
      clearInterval: () => {},
      console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    });

    return { context, windowObj, documentObj, headChildren, insertBeforeCalls, listeners, hostOverrideEl };
  }

  it('omits keepStyleAtTail and __AD_ASTRA_STYLE_OBSERVER__ from buildAdAstraInjectionBundle()', () => {
    const bundle = buildAdAstraInjectionBundle(DEFAULT_AD_ASTRA_CONFIG, { rootDir: REPO_ROOT });
    assert.equal(bundle.code.includes('keepStyleAtTail'), false);
    assert.equal(bundle.code.includes('__AD_ASTRA_STYLE_OBSERVER__'), false);
  });

  it('enforces DENIED_PATH_RE, PRELOAD_MARKERS threshold, loading defer vs DOMContentLoaded, and #adastra-host-override insertion order in vm sandbox', () => {
    const liveBundle = buildAdAstraInjectionBundle(DEFAULT_AD_ASTRA_CONFIG, {
      rootDir: REPO_ROOT,
      isNewDocument: false,
    });
    const newDocBundle = buildAdAstraInjectionBundle(DEFAULT_AD_ASTRA_CONFIG, {
      rootDir: REPO_ROOT,
      isNewDocument: true,
    });

    // 1. DENIED_PATH_RE: /preview and /devtools return skipped-non-host
    for (const deniedPath of ['/preview', '/preview/frame', '/devtools', '/devtools/inspector.html']) {
      const env = createSandboxEnv({ pathname: deniedPath });
      const res = vm.runInContext(liveBundle.code, env.context);
      assert.equal(res?.status, 'skipped-non-host', `expected skipped-non-host for ${deniedPath}`);
      assert.equal(res?.reason, 'denied-path');
    }

    // 2. Missing PRELOAD_MARKERS (<3 items) returns skipped-non-host
    const lowMarkerEnv = createSandboxEnv({
      pathname: '/',
      preloadMarkers: ['nativeStorage', 'agent'],
    });
    const lowMarkerRes = vm.runInContext(liveBundle.code, lowMarkerEnv.context);
    assert.equal(lowMarkerRes?.status, 'skipped-non-host');
    assert.equal(lowMarkerRes?.reason, 'no-preload-marker');
    assert.equal(lowMarkerRes?.markers, 2);

    // 3. readyState === 'loading': isNewDocument=false returns defer without listener
    const loadingLiveEnv = createSandboxEnv({
      pathname: '/',
      readyState: 'loading',
    });
    const loadingLiveRes = vm.runInContext(liveBundle.code, loadingLiveEnv.context);
    assert.equal(loadingLiveRes?.status, 'defer');
    assert.equal(loadingLiveEnv.listeners.length, 0);

    // 4. readyState === 'loading': isNewDocument=true registers one-shot DOMContentLoaded listener
    const loadingNewDocEnv = createSandboxEnv({
      pathname: '/',
      readyState: 'loading',
    });
    const loadingNewDocRes = vm.runInContext(newDocBundle.code, loadingNewDocEnv.context);
    assert.equal(loadingNewDocRes?.status, 'defer');
    assert.equal(loadingNewDocRes?.reason, 'waiting-dom-ready');
    assert.equal(loadingNewDocEnv.listeners.length, 1);
    assert.equal(loadingNewDocEnv.listeners[0].type, 'DOMContentLoaded');
    assert.equal(loadingNewDocEnv.listeners[0].opts?.once, true);
    assert.equal(typeof loadingNewDocEnv.windowObj.__AD_ASTRA_PENDING_BOOT__, 'function');

    // 5. #adastra-runtime-loader-style is inserted before #adastra-host-override when present
    const styleOrderEnv = createSandboxEnv({
      pathname: '/',
      readyState: 'complete',
      withHostOverride: true,
    });
    vm.runInContext(liveBundle.code, styleOrderEnv.context);
    assert.equal(styleOrderEnv.insertBeforeCalls.length, 1);
    assert.equal(styleOrderEnv.insertBeforeCalls[0].newNode.id, 'adastra-runtime-loader-style');
    assert.equal(styleOrderEnv.insertBeforeCalls[0].refNode, styleOrderEnv.hostOverrideEl);
    const loaderIdx = styleOrderEnv.headChildren.findIndex(
      (node) => node.id === 'adastra-runtime-loader-style',
    );
    const overrideIdx = styleOrderEnv.headChildren.findIndex(
      (node) => node.id === 'adastra-host-override',
    );
    assert.ok(loaderIdx !== -1 && overrideIdx !== -1);
    assert.ok(loaderIdx < overrideIdx, 'runtime loader style must precede #adastra-host-override');
  });

  it('defaults to schemaVersion 1, preset lunar, and sanitizes customEpigraphs by stripping <> and truncating to 120 chars', async () => {
    assert.equal(DEFAULT_AD_ASTRA_CONFIG.schemaVersion, 1);
    assert.equal(DEFAULT_AD_ASTRA_CONFIG.preset, 'lunar');

    await withIsolatedAdAstraHome(() => {
      const defaults = readAdAstraConfig();
      assert.equal(defaults.schemaVersion, 1);
      assert.equal(defaults.preset, 'lunar');
    });

    const dirtyLong = `<script>alert("x")</script> ${'A'.repeat(200)}`;
    const sanitized = sanitizeAdAstraConfig({
      customEpigraphs: {
        lunar: dirtyLong,
      },
    });
    const value = sanitized.customEpigraphs.lunar;
    assert.equal(typeof value, 'string');
    assert.equal(value.includes('<'), false);
    assert.equal(value.includes('>'), false);
    assert.equal(value.length, 120);
    assert.ok(value.startsWith('scriptalert("x")/script AAAA'));
  });
});

describe('discovery.mjs engineMode ad-astra target filtering', () => {
  const ws = 'ws://127.0.0.1:9222/devtools/page/TEST1';

  it('filters strictly to local Antigravity Hub pages when engineMode is ad-astra while preserving default behavior', () => {
    const cases = [
      {
        label: 'vscode-file workbench',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'vscode-file://vscode-app/c:/Program%20Files/Antigravity/resources/app/out/vs/code/electron-browser/workbench/workbench.html',
          title: 'Antigravity',
        },
        adAstra: false,
        defaultMode: true,
      },
      {
        label: 'file:// workbench.html',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'file:///C:/Users/test/AppData/Local/Programs/Antigravity/resources/app/workbench.html',
          title: 'Antigravity',
        },
        adAstra: false,
        defaultMode: true,
      },
      {
        label: 'empty title on loopback root',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'http://127.0.0.1:41234/',
          title: '',
        },
        adAstra: false,
        defaultMode: true,
      },
      {
        label: '/preview path',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'http://127.0.0.1:41234/preview/session',
          title: 'Antigravity',
        },
        adAstra: false,
        defaultMode: true,
      },
      {
        label: '/assets path',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'http://127.0.0.1:41234/assets/index.html',
          title: 'Antigravity',
        },
        adAstra: false,
        defaultMode: true,
      },
      {
        label: '/devtools path',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'http://127.0.0.1:41234/devtools/inspector.html',
          title: 'Antigravity',
        },
        adAstra: false,
        defaultMode: true,
      },
      {
        label: 'non-Antigravity title on loopback root',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'http://127.0.0.1:41234/',
          title: 'Some Other App',
        },
        adAstra: false,
        defaultMode: false,
      },
      {
        label: 'Antigravity Hub on 127.0.0.1',
        target: {
          type: 'page',
          webSocketDebuggerUrl: ws,
          url: 'http://127.0.0.1:41234/',
          title: 'Antigravity',
        },
        adAstra: true,
        defaultMode: true,
      },
    ];

    for (const item of cases) {
      assert.equal(
        isEligibleTarget(item.target, { engineMode: 'ad-astra' }),
        item.adAstra,
        `engineMode=ad-astra mismatch for ${item.label}`,
      );
      assert.equal(
        isEligibleTarget(item.target),
        item.defaultMode,
        `default mode mismatch for ${item.label}`,
      );
    }
  });
});

function extractStrippedFunction(tsSource, fnName) {
  const jsSource = stripTypeScriptTypes(tsSource);
  const declRe = new RegExp(`\\bfunction\\s+${fnName}\\s*\\(`);
  const match = declRe.exec(jsSource);
  assert.ok(match, `expected function ${fnName} in TypeScript source`);

  const startIdx = match.index;
  const openParenIdx = jsSource.indexOf('(', startIdx);
  let parenDepth = 0;
  let closeParenIdx = -1;
  for (let i = openParenIdx; i < jsSource.length; i += 1) {
    const ch = jsSource[i];
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') {
      parenDepth -= 1;
      if (parenDepth === 0) {
        closeParenIdx = i;
        break;
      }
    }
  }
  assert.ok(closeParenIdx > openParenIdx, `unterminated parameter list for ${fnName}`);

  const openBraceIdx = jsSource.indexOf('{', closeParenIdx);
  assert.ok(openBraceIdx > closeParenIdx, `missing function body for ${fnName}`);
  let braceDepth = 0;
  let closeBraceIdx = -1;
  for (let i = openBraceIdx; i < jsSource.length; i += 1) {
    const ch = jsSource[i];
    if (ch === '{') braceDepth += 1;
    else if (ch === '}') {
      braceDepth -= 1;
      if (braceDepth === 0) {
        closeBraceIdx = i;
        break;
      }
    }
  }
  assert.ok(closeBraceIdx > openBraceIdx, `unterminated function body for ${fnName}`);

  return jsSource.slice(startIdx, closeBraceIdx + 1);
}

describe('Host Overlay telemetry dedup & CDP config persistence', () => {
  it('computeEffectiveVisibility preserves Pulse quota when Capsule is absent and deduplicates when Capsule is present', () => {
    const telemetryPath = path.join(
      REPO_ROOT,
      'packages',
      'host-overlay',
      'src',
      'widgets',
      'telemetry-interop.ts',
    );
    const source = fs.readFileSync(telemetryPath, 'utf8');

    assert.match(
      source,
      /function\s+computeEffectiveVisibility\s*\([^)]*\bhasCapsule\b/,
      'expected computeEffectiveVisibility to accept hasCapsule parameter',
    );
    assert.match(
      source,
      /computeEffectiveVisibility\(\s*cfg\s*,\s*hasCapsule\s*\)/,
      'expected syncTelemetryInterop to pass hasCapsule to computeEffectiveVisibility',
    );

    const fnSource = extractStrippedFunction(source, 'computeEffectiveVisibility');
    const computeEffectiveVisibility = vm.runInNewContext(`(${fnSource})`, {});
    assert.equal(typeof computeEffectiveVisibility, 'function');

    const dedupCfg = {
      unifyEnabled: true,
      pulseSpeed: true,
      pulseCache: true,
      pulseContext: true,
      pulseQuota: false,
      capsuleQuota: true,
      capsuleContext: false,
    };

    const withoutCapsule = computeEffectiveVisibility(dedupCfg, false);
    assert.equal(withoutCapsule.pulse.quota, true);
    assert.equal(withoutCapsule.pulseNative.quota, true);

    const withCapsule = computeEffectiveVisibility(dedupCfg, true);
    assert.equal(withCapsule.pulse.quota, false);
    assert.equal(withCapsule.pulseNative.quota, false);

    const disabled = computeEffectiveVisibility({ ...dedupCfg, unifyEnabled: false }, true);
    assert.equal(disabled.pulse.quota, true);
    assert.equal(disabled.pulseNative.quota, null);
  });

  it('src/daemon/index.mjs handles patchAdAstraConfig CDP binding by persisting to disk and broadcasting', () => {
    const daemonPath = path.join(REPO_ROOT, 'src', 'daemon', 'index.mjs');
    const source = fs.readFileSync(daemonPath, 'utf8');

    assert.match(
      source,
      /import\s*\{[\s\S]*?\bwriteAdAstraConfig\b[\s\S]*?\}\s*from\s*['"]\.\/ad-astra-bridge\.mjs['"]/,
      'expected src/daemon/index.mjs to import writeAdAstraConfig from ./ad-astra-bridge.mjs',
    );

    const bindingStart = source.indexOf('const handleBindingCalled =');
    assert.ok(bindingStart > 0, 'expected handleBindingCalled in src/daemon/index.mjs');
    const bindingEnd = source.indexOf('const attachTarget =', bindingStart);
    assert.ok(bindingEnd > bindingStart, 'expected attachTarget after handleBindingCalled');
    const bindingBlock = source.slice(bindingStart, bindingEnd);

    const branchMatch = bindingBlock.match(
      /payload\.type\s*===\s*['"]patchAdAstraConfig['"][\s\S]*?(?=\}\s*else\s+if\b|\}\s*\}\s*catch\b)/,
    );
    assert.ok(branchMatch, 'expected patchAdAstraConfig branch in handleBindingCalled');
    const branchBody = branchMatch[0];
    assert.match(
      branchBody,
      /\bwriteAdAstraConfig\s*\(/,
      'expected patchAdAstraConfig branch to persist via writeAdAstraConfig()',
    );
    assert.match(
      branchBody,
      /\bbroadcastAdAstraConfigUpdate\s*\(/,
      'expected patchAdAstraConfig branch to broadcast via broadcastAdAstraConfigUpdate()',
    );
  });

  it('packages/host-overlay/src/main.ts persists patches via __agyGuiseCall/patchAdAstraConfig and guards against writes during dispose', () => {
    const mainPath = path.join(REPO_ROOT, 'packages', 'host-overlay', 'src', 'main.ts');
    const source = fs.readFileSync(mainPath, 'utf8');

    assert.match(source, /\b__agyGuiseCall\b/, 'expected __agyGuiseCall in host-overlay main.ts');
    assert.match(
      source,
      /JSON\.stringify\(\s*\{\s*type:\s*['"]patchAdAstraConfig['"]\s*,\s*patch\s*\}\s*\)/,
      'expected __agyGuiseCall to serialize patchAdAstraConfig payload',
    );

    assert.match(
      source,
      /private\s+isDisposing\s*=\s*false/,
      'expected isDisposing guard flag on AdAstraRuntime',
    );
    assert.match(
      source,
      /persistUserPatch\s*\([^)]*\)[^{]*\{\s*if\s*\(\s*this\.isDisposing\s*\)\s*return;/,
      'expected persistUserPatch to bail out when this.isDisposing is true',
    );
    assert.match(
      source,
      /public\s+disableInternal\s*\(\s*\)[^{]*\{[\s\S]*?this\.isDisposing\s*=\s*true;/,
      'expected disableInternal() to set this.isDisposing = true before disabling',
    );
    assert.match(
      source,
      /public\s+dispose\s*\(\s*\)[^{]*\{[\s\S]*?this\.isDisposing\s*=\s*true;/,
      'expected dispose() to set this.isDisposing = true',
    );

    const disposeBlockStart = source.indexOf('win.__AD_ASTRA_DISPOSE__ =');
    assert.ok(disposeBlockStart > 0, 'expected win.__AD_ASTRA_DISPOSE__ handler in main.ts');
    const disposeBlockEnd = source.indexOf('const boot =', disposeBlockStart);
    assert.ok(disposeBlockEnd > disposeBlockStart, 'expected boot handler after __AD_ASTRA_DISPOSE__');
    const disposeBlock = source.slice(disposeBlockStart, disposeBlockEnd);
    const disposeCodeOnly = disposeBlock.replace(/\/\/[^\n]*/g, '');

    assert.match(
      disposeCodeOnly,
      /runtime\.disableInternal\s*\(\s*\)/,
      'expected __AD_ASTRA_DISPOSE__ to use runtime.disableInternal() so teardown does not persist enabled:false',
    );
    assert.equal(
      /\bapi\.disable\s*\(\s*\)/.test(disposeCodeOnly),
      false,
      'expected __AD_ASTRA_DISPOSE__ not to call persisting api.disable() directly',
    );
  });
});

describe('turn smooth scroll', () => {
  const turnSmoothScrollSource = fs.readFileSync(
    path.join(REPO_ROOT, 'src', 'browser', 'turn-smooth-scroll.js'),
    'utf8',
  );

  function createTurnScrollSandbox({ reducedMotionMatches = false } = {}) {
    let nowMs = 1000;
    let nextRafId = 1;
    const rafQueue = new Map();
    const nativeScrollIntoViewCalls = [];
    const nativeScrollToCalls = [];

    function matchesSingleSelector(el, sel) {
      const s = sel.trim();
      if (!s) return false;
      if (s === '*') return true;
      const attrValMatch = /^\[([a-zA-Z0-9_-]+)="([^"]*)"\]$/.exec(s);
      if (attrValMatch) {
        return el.getAttribute(attrValMatch[1]) === attrValMatch[2];
      }
      const attrPresenceMatch = /^\[([a-zA-Z0-9_-]+)\]$/.exec(s);
      if (attrPresenceMatch) {
        return el.hasAttribute(attrPresenceMatch[1]);
      }
      return false;
    }

    function matchesSelector(el, selector) {
      return String(selector)
        .split(',')
        .some((part) => matchesSingleSelector(el, part));
    }

    class MockEventTarget {
      constructor() {
        this._listeners = [];
      }

      addEventListener(type, fn, opts) {
        const capture = typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
        this._listeners.push({ type, fn, capture });
      }

      removeEventListener(type, fn, opts) {
        const capture = typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
        const idx = this._listeners.findIndex(
          (item) => item.type === type && item.fn === fn && item.capture === capture,
        );
        if (idx !== -1) this._listeners.splice(idx, 1);
      }

      _invokeListeners(type, event, capturePhase) {
        for (const item of [...this._listeners]) {
          if (item.type === type && item.capture === capturePhase) {
            item.fn.call(this, event);
          }
        }
      }
    }

    class MockElement extends MockEventTarget {
      constructor(tagName, attrs = {}, opts = {}) {
        super();
        this.nodeType = 1;
        this.tagName = String(tagName).toUpperCase();
        this.isConnected = true;
        this._attrs = new Map(Object.entries(attrs));
        this.children = [];
        this.parentElement = null;
        this.style = Object.assign({}, opts.style || {});
        this.scrollTop = opts.scrollTop || 0;
        this.scrollLeft = opts.scrollLeft || 0;
        this.scrollHeight = opts.scrollHeight || 0;
        this.clientHeight = opts.clientHeight || 0;
        this.clientWidth = opts.clientWidth || 720;
        this.offsetHeight = opts.offsetHeight || 0;
        this.offsetTop = opts.offsetTop || 0;
        this._contentTop = opts.contentTop !== undefined ? opts.contentTop : null;
        this._rectTop = opts.rectTop !== undefined ? opts.rectTop : 0;
      }

      appendChild(child) {
        child.parentElement = this;
        this.children.push(child);
        return child;
      }

      getAttribute(name) {
        return this._attrs.has(name) ? this._attrs.get(name) : null;
      }

      setAttribute(name, value) {
        this._attrs.set(name, String(value));
      }

      hasAttribute(name) {
        return this._attrs.has(name);
      }

      matches(selector) {
        return matchesSelector(this, selector);
      }

      closest(selector) {
        let cur = this;
        while (cur) {
          if (cur.matches(selector)) return cur;
          cur = cur.parentElement;
        }
        return null;
      }

      contains(node) {
        let cur = node;
        while (cur) {
          if (cur === this) return true;
          cur = cur.parentElement;
        }
        return false;
      }

      querySelectorAll(selector) {
        const out = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (child.matches(selector)) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      }

      querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
      }

      getBoundingClientRect() {
        if (this._contentTop !== null && this.parentElement) {
          const vpTop = this.parentElement._rectTop || 0;
          const top = vpTop + (this._contentTop - (this.parentElement.scrollTop || 0));
          const height = this.offsetHeight || 120;
          return { top, left: 0, width: this.clientWidth, height, bottom: top + height };
        }
        const height = this.clientHeight || this.offsetHeight || 600;
        return {
          top: this._rectTop,
          left: 0,
          width: this.clientWidth,
          height,
          bottom: this._rectTop + height,
        };
      }
    }

    const origScrollIntoView = function nativeScrollIntoView(arg) {
      nativeScrollIntoViewCalls.push({ target: this, arg });
      if (this._contentTop !== null && this.parentElement) {
        this.parentElement.scrollTop = this._contentTop;
      }
    };

    const origScrollTo = function nativeScrollTo(arg1, arg2) {
      nativeScrollToCalls.push({ target: this, args: [arg1, arg2] });
      if (arg1 && typeof arg1 === 'object' && typeof arg1.top === 'number') {
        this.scrollTop = arg1.top;
      } else if (typeof arg2 === 'number') {
        this.scrollTop = arg2;
      }
    };

    MockElement.prototype.scrollIntoView = origScrollIntoView;
    MockElement.prototype.scrollTo = origScrollTo;

    const body = new MockElement('body', {}, { clientHeight: 900, clientWidth: 1280 });

    // Excluded subagent conversation view (must be ignored by main viewport lookup)
    const subagentWrap = new MockElement('div', { 'data-testid': 'subagent-tab-conversation' });
    const subagentView = new MockElement('div', { 'data-testid': 'conversation-view' });
    const subagentViewport = new MockElement(
      'div',
      { 'data-testid': 'autoscroll-viewport' },
      { scrollHeight: 3000, clientHeight: 500, style: { overflowY: 'auto' } },
    );
    subagentView.appendChild(subagentViewport);
    subagentWrap.appendChild(subagentView);
    body.appendChild(subagentWrap);

    // Main conversation view
    const convView = new MockElement('div', { 'data-testid': 'conversation-view' });
    const navEl = new MockElement('div', { 'data-testid': 'conversation-navigator' });
    const dotBtn = new MockElement('button', { 'data-testid': 'turn-dot-3' });
    navEl.appendChild(dotBtn);

    const viewport = new MockElement(
      'div',
      { 'data-testid': 'autoscroll-viewport' },
      { scrollHeight: 4000, clientHeight: 600, rectTop: 80, style: { overflowY: 'auto' } },
    );
    const turnEl = new MockElement(
      'div',
      { 'data-testid': 'turn-item-3' },
      { contentTop: 1800, offsetHeight: 200 },
    );
    viewport.appendChild(turnEl);
    convView.appendChild(navEl);
    convView.appendChild(viewport);
    body.appendChild(convView);

    const documentObj = new MockEventTarget();
    documentObj.documentElement = body;
    documentObj.body = body;
    documentObj.querySelector = (sel) => body.querySelector(sel);
    documentObj.querySelectorAll = (sel) => body.querySelectorAll(sel);

    const windowObj = new MockEventTarget();
    windowObj.document = documentObj;
    windowObj.Element = MockElement;
    windowObj.getComputedStyle = (el) => ({
      display: el.style.display || 'block',
      visibility: el.style.visibility || 'visible',
      overflowY: el.style.overflowY || 'visible',
    });
    windowObj.matchMedia = (query) => ({
      media: query,
      matches: query === '(prefers-reduced-motion: reduce)' ? reducedMotionMatches : false,
    });
    windowObj.requestAnimationFrame = (cb) => {
      const id = nextRafId;
      nextRafId += 1;
      rafQueue.set(id, cb);
      return id;
    };
    windowObj.cancelAnimationFrame = (id) => {
      rafQueue.delete(id);
    };

    function dispatchEventOn(target, type, extra = {}) {
      const event = Object.assign({ type, target }, extra);
      windowObj._invokeListeners(type, event, true);
      documentObj._invokeListeners(type, event, true);
      if (target && typeof target._invokeListeners === 'function') {
        target._invokeListeners(type, event, true);
        target._invokeListeners(type, event, false);
      }
      if (type !== 'scroll') {
        documentObj._invokeListeners(type, event, false);
        windowObj._invokeListeners(type, event, false);
      }
    }

    function flushFrame(stepMs = 16) {
      nowMs += stepMs;
      const entries = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of entries) {
        cb(nowMs);
      }
      return entries.length;
    }

    function flushAllFrames(stepMs = 40, maxFrames = 40) {
      let ticks = 0;
      while (rafQueue.size > 0 && ticks < maxFrames) {
        flushFrame(stepMs);
        ticks += 1;
      }
      return ticks;
    }

    const __modules = Object.create(null);
    const context = vm.createContext({
      __modules,
      window: windowObj,
      document: documentObj,
      Element: MockElement,
      performance: { now: () => nowMs },
      requestAnimationFrame: windowObj.requestAnimationFrame,
      cancelAnimationFrame: windowObj.cancelAnimationFrame,
      setTimeout,
      clearTimeout,
      console,
    });

    vm.runInContext(turnSmoothScrollSource, context);

    return {
      __modules,
      MockElement,
      origScrollIntoView,
      origScrollTo,
      nativeScrollIntoViewCalls,
      nativeScrollToCalls,
      navEl,
      dotBtn,
      convView,
      viewport,
      subagentViewport,
      turnEl,
      windowObj,
      documentObj,
      rafQueue,
      dispatchEventOn,
      flushFrame,
      flushAllFrames,
      advanceClock(ms) {
        nowMs += ms;
      },
    };
  }

  it('intercepts scrollIntoView, scrollTo, and direct scrollTop jumps after navigator click and smoothly interpolates to target', () => {
    const env = createTurnScrollSandbox();
    const ctrl = env.__modules.createTurnSmoothScroll({ reducedMotion: 'system' });

    try {
      // 1. scrollIntoView interception
      env.viewport.scrollTop = 0;
      env.dispatchEventOn(env.dotBtn, 'pointerdown', { button: 0 });
      env.dispatchEventOn(env.dotBtn, 'click');
      env.turnEl.scrollIntoView({ block: 'start' });

      assert.equal(env.nativeScrollIntoViewCalls.length, 0, 'scrollIntoView should be intercepted');
      assert.equal(env.viewport.scrollTop, 0, 'must not jump immediately on the synchronous call');
      assert.ok(env.rafQueue.size > 0, 'expected requestAnimationFrame animation to be scheduled');

      env.flushFrame(120);
      assert.ok(
        env.viewport.scrollTop > 0 && env.viewport.scrollTop < 1800,
        `expected mid-animation scrollTop between 0 and 1800, got ${env.viewport.scrollTop}`,
      );

      env.flushAllFrames(60);
      assert.equal(env.viewport.scrollTop, 1800);
      assert.equal(env.subagentViewport.scrollTop, 0);

      // 2. scrollTo interception
      env.dispatchEventOn(env.dotBtn, 'click');
      env.viewport.scrollTo({ top: 400 });

      assert.equal(env.nativeScrollToCalls.length, 0, 'scrollTo should be intercepted');
      assert.equal(env.viewport.scrollTop, 1800);
      env.flushFrame(100);
      assert.ok(
        env.viewport.scrollTop < 1800 && env.viewport.scrollTop > 400,
        `expected mid-animation scrollTop between 400 and 1800, got ${env.viewport.scrollTop}`,
      );
      env.flushAllFrames(60);
      assert.equal(env.viewport.scrollTop, 400);

      // 3. Direct scrollTop jump >24px fallback interception
      env.dispatchEventOn(env.dotBtn, 'click');
      env.viewport.scrollTop = 2200;
      env.dispatchEventOn(env.viewport, 'scroll');

      assert.equal(
        env.viewport.scrollTop,
        400,
        'direct scrollTop jump should roll back to starting position on the same frame',
      );
      assert.ok(env.rafQueue.size > 0, 'expected fallback smooth scroll RAF to be scheduled');

      env.flushFrame(120);
      assert.ok(
        env.viewport.scrollTop > 400 && env.viewport.scrollTop < 2200,
        `expected fallback mid-animation scrollTop between 400 and 2200, got ${env.viewport.scrollTop}`,
      );
      env.flushAllFrames(60);
      assert.equal(env.viewport.scrollTop, 2200);
    } finally {
      ctrl.destroy();
    }
  });

  it('cancels an active smooth scroll immediately when a wheel event fires', () => {
    const env = createTurnScrollSandbox();
    const ctrl = env.__modules.createTurnSmoothScroll({ reducedMotion: 'off' });

    try {
      env.viewport.scrollTop = 0;
      env.dispatchEventOn(env.dotBtn, 'click');
      env.viewport.scrollTo({ top: 2000 });

      env.flushFrame(100);
      const midPos = env.viewport.scrollTop;
      assert.ok(midPos > 0 && midPos < 2000, `expected partial progress, got ${midPos}`);
      assert.ok(env.rafQueue.size > 0);

      env.dispatchEventOn(env.viewport, 'wheel');
      assert.equal(env.rafQueue.size, 0, 'wheel must cancel pending RAF immediately');

      env.flushAllFrames(60);
      assert.equal(env.viewport.scrollTop, midPos, 'scrollTop must stay paused after wheel interrupt');
    } finally {
      ctrl.destroy();
    }
  });

  it('does not intercept when reducedMotion is on', () => {
    const env = createTurnScrollSandbox();
    const ctrl = env.__modules.createTurnSmoothScroll({ reducedMotion: 'on' });

    try {
      env.viewport.scrollTop = 0;
      env.dispatchEventOn(env.dotBtn, 'click');
      env.turnEl.scrollIntoView({ block: 'start' });
      assert.equal(env.nativeScrollIntoViewCalls.length, 1);
      assert.equal(env.viewport.scrollTop, 1800);
      assert.equal(env.rafQueue.size, 0);

      env.dispatchEventOn(env.dotBtn, 'click');
      env.viewport.scrollTo({ top: 500 });
      assert.equal(env.nativeScrollToCalls.length, 1);
      assert.equal(env.viewport.scrollTop, 500);
      assert.equal(env.rafQueue.size, 0);

      env.dispatchEventOn(env.dotBtn, 'click');
      env.viewport.scrollTop = 1600;
      env.dispatchEventOn(env.viewport, 'scroll');
      assert.equal(env.viewport.scrollTop, 1600, 'direct scrollTop jump should not be rolled back');
      assert.equal(env.rafQueue.size, 0);
    } finally {
      ctrl.destroy();
    }
  });

  it('restores Element.prototype.scrollIntoView and scrollTo accurately on destroy()', () => {
    const env = createTurnScrollSandbox();
    const ctrl = env.__modules.createTurnSmoothScroll({ reducedMotion: 'system' });

    assert.notEqual(env.MockElement.prototype.scrollIntoView, env.origScrollIntoView);
    assert.notEqual(env.MockElement.prototype.scrollTo, env.origScrollTo);

    ctrl.destroy();

    assert.equal(env.MockElement.prototype.scrollIntoView, env.origScrollIntoView);
    assert.equal(env.MockElement.prototype.scrollTo, env.origScrollTo);

    // If another wrapper replaced scrollTo after us, destroy() must not clobber it
    const ctrl2 = env.__modules.createTurnSmoothScroll({ reducedMotion: 'system' });
    const thirdPartyScrollTo = function thirdParty() {};
    env.MockElement.prototype.scrollTo = thirdPartyScrollTo;
    ctrl2.destroy();
    assert.equal(env.MockElement.prototype.scrollIntoView, env.origScrollIntoView);
    assert.equal(env.MockElement.prototype.scrollTo, thirdPartyScrollTo);
  });

  it('wires turn-smooth-scroll into AGY Guise builder/runtime and Ad Astra host-overlay main.ts dispose()', () => {
    const builderSource = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'daemon', 'builder.mjs'),
      'utf8',
    );
    const runtimeSource = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'browser', 'runtime.js'),
      'utf8',
    );
    const turnIdx = builderSource.indexOf("'turn-smooth-scroll.js'");
    const runtimeIdx = builderSource.indexOf("'runtime.js'");
    assert.ok(turnIdx > 0 && runtimeIdx > turnIdx, 'expected turn-smooth-scroll.js before runtime.js in builder.mjs');
    assert.match(runtimeSource, /createTurnSmoothScroll/, 'expected runtime.js to initialize createTurnSmoothScroll');

    const adAstraSmoothPath = path.join(
      REPO_ROOT,
      'packages',
      'host-overlay',
      'src',
      'dom-adapters',
      'smooth-turn-scroll.ts',
    );
    assert.equal(
      fs.existsSync(adAstraSmoothPath),
      true,
      'expected packages/host-overlay/src/dom-adapters/smooth-turn-scroll.ts to exist',
    );

    const adAstraMainSource = fs.readFileSync(
      path.join(REPO_ROOT, 'packages', 'host-overlay', 'src', 'main.ts'),
      'utf8',
    );
    assert.match(
      adAstraMainSource,
      /import\s*\{[^}]*\bcreateSmoothTurnScroll\b[^}]*\}\s*from\s*['"]\.\/dom-adapters\/smooth-turn-scroll['"]/,
      'expected packages/host-overlay/src/main.ts to import createSmoothTurnScroll',
    );
    assert.match(
      adAstraMainSource,
      /\bcreateSmoothTurnScroll\s*\(/,
      'expected packages/host-overlay/src/main.ts to instantiate createSmoothTurnScroll',
    );

    const disposeStart = adAstraMainSource.indexOf('public dispose(): void');
    assert.ok(disposeStart > 0, 'expected public dispose(): void in host-overlay main.ts');
    const disposeEnd = adAstraMainSource.indexOf('public start(): void', disposeStart);
    assert.ok(disposeEnd > disposeStart, 'expected public start(): void after dispose()');
    const disposeBody = adAstraMainSource.slice(disposeStart, disposeEnd);
    assert.match(
      disposeBody,
      /this\.smoothTurnScroll\.dispose\s*\(\s*\)/,
      'expected host-overlay main.ts dispose() to call this.smoothTurnScroll.dispose()',
    );
  });
});
