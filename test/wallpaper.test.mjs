import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { DEFAULT_CONFIG, sanitizeConfig } from '../src/config/store.mjs';
import {
  MAX_WALLPAPER_DATA_URL_BYTES,
  clearWallpaper,
  computeWallpaperId,
  readWallpaper,
  validateWallpaperDataUrl,
  writeWallpaper,
} from '../src/config/wallpaper-store.mjs';
import { startPanelServer } from '../src/panel/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PALETTE_SCRIPT_PATH = path.join(ROOT_DIR, 'src', 'browser', 'wallpaper-palette.js');

function makeDataUrl(mime, headerBytes, totalLength = 32) {
  const buf = Buffer.alloc(totalLength, 0x2a);
  Buffer.from(headerBytes).copy(buf, 0);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function makeValidWebpDataUrl() {
  const buf = Buffer.alloc(32, 0x11);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(24, 4);
  buf.write('WEBP', 8, 'ascii');
  return `data:image/webp;base64,${buf.toString('base64')}`;
}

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
  return requestPanel(port, {
    method: 'POST',
    reqPath,
    headers: {
      'Content-Type': 'application/json',
      ...(uiToken ? { 'X-Sidecar-Token': uiToken } : {}),
      ...headers,
    },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
}

function loadPaletteModule() {
  const code = fs.readFileSync(PALETTE_SCRIPT_PATH, 'utf8');
  const sandbox = {
    window: {},
    globalThis: {},
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'wallpaper-palette.js' });
  return sandbox.window.__agyGuisePalette;
}

function buildSolidRgbaPixels(width, height, regions) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      let color = regions[0].color;
      for (const region of regions) {
        if (x >= region.x0 && x < region.x1 && y >= region.y0 && y < region.y1) {
          color = region.color;
        }
      }
      data[idx] = color[0];
      data[idx + 1] = color[1];
      data[idx + 2] = color[2];
      data[idx + 3] = 255;
    }
  }
  return data;
}

describe('wallpaper-store', () => {
  it('validates PNG, JPEG, WebP, and GIF data URLs and rejects forged, oversized, or invalid payloads', () => {
    const pngUrl = makeDataUrl('image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpgUrl = makeDataUrl('image/jpeg', [0xff, 0xd8, 0xff, 0xe0]);
    const gifUrl = makeDataUrl('image/gif', [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    const webpUrl = makeValidWebpDataUrl();

    assert.equal(validateWallpaperDataUrl(pngUrl).mime, 'image/png');
    assert.equal(validateWallpaperDataUrl(jpgUrl).mime, 'image/jpeg');
    assert.equal(validateWallpaperDataUrl(gifUrl).mime, 'image/gif');
    assert.equal(validateWallpaperDataUrl(webpUrl).mime, 'image/webp');

    // Forged magic bytes (JPEG bytes labeled as PNG)
    const forged = makeDataUrl('image/png', [0xff, 0xd8, 0xff, 0xe0]);
    assert.deepEqual(validateWallpaperDataUrl(forged), { ok: false, error: 'WALLPAPER_MAGIC_MISMATCH' });

    // Unsupported MIME
    const svg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64')}`;
    assert.deepEqual(validateWallpaperDataUrl(svg), { ok: false, error: 'WALLPAPER_UNSUPPORTED_FORMAT' });

    // Oversized > 3 MiB
    const oversized = `data:image/png;base64,${'A'.repeat(MAX_WALLPAPER_DATA_URL_BYTES + 32)}`;
    assert.deepEqual(validateWallpaperDataUrl(oversized), { ok: false, error: 'WALLPAPER_TOO_LARGE' });

    // Empty / non-string
    assert.deepEqual(validateWallpaperDataUrl(''), { ok: false, error: 'WALLPAPER_EMPTY' });
    assert.deepEqual(validateWallpaperDataUrl(123), { ok: false, error: 'WALLPAPER_INVALID_TYPE' });
  });

  it('writes, reads, and clears wallpaper atomically without leaving .tmp files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-wp-store-'));
    try {
      assert.equal(readWallpaper(tmpDir), null);

      const pngUrl = makeDataUrl('image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const saved = writeWallpaper(pngUrl, tmpDir);
      assert.equal(saved.id, computeWallpaperId(pngUrl));
      assert.match(saved.id, /^wp-[a-f0-9]{12}$/);
      assert.equal(saved.mime, 'image/png');
      assert.equal(saved.dataUrl, pngUrl);
      assert.deepEqual(fs.readdirSync(tmpDir), ['wallpaper.json']);

      const loaded = readWallpaper(tmpDir);
      assert.equal(loaded.id, saved.id);
      assert.equal(loaded.mime, 'image/png');
      assert.equal(loaded.dataUrl, pngUrl);

      clearWallpaper(tmpDir);
      assert.equal(readWallpaper(tmpDir), null);
      assert.deepEqual(fs.readdirSync(tmpDir), []);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('panel server wallpaper routes', () => {
  const servers = [];

  afterEach(async () => {
    while (servers.length > 0) {
      const srv = servers.pop();
      await new Promise((resolve) => srv.close(resolve));
    }
  });

  it('serves /wallpaper-palette.js, manages GET/POST /api/wallpaper, and keeps /api/config at 32KB limit', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-wp-srv-'));
    try {
      let config = sanitizeConfig(DEFAULT_CONFIG);
      let wpUpdatedCalls = [];
      let cfgUpdatedCalls = [];
      const uiToken = 'wp-test-token';

      const server = await startPanelServer({
        port: 0,
        preview: false,
        uiToken,
        actions: {
          readConfig: () => config,
          writeConfig: (patch) => {
            config = sanitizeConfig({ ...config, ...patch });
            return config;
          },
          resetConfig: () => {
            config = sanitizeConfig(DEFAULT_CONFIG);
            return config;
          },
          readWallpaper: () => readWallpaper(tmpDir),
          writeWallpaper: (dataUrl) => writeWallpaper(dataUrl, tmpDir),
          clearWallpaper: () => clearWallpaper(tmpDir),
          onConfigUpdated: (next) => cfgUpdatedCalls.push(next),
          onWallpaperUpdated: (asset) => wpUpdatedCalls.push(asset),
        },
      });
      servers.push(server);
      const { port } = server.address();

      const paletteRes = await requestPanel(port, { reqPath: '/wallpaper-palette.js' });
      assert.equal(paletteRes.status, 200);
      assert.match(paletteRes.headers['content-type'], /^application\/javascript/);
      assert.ok(paletteRes.text.includes('extractPaletteFromPixels'));

      const state0 = JSON.parse((await requestPanel(port, { reqPath: '/api/state' })).text);
      assert.equal(state0.wallpaperMeta, null);
      const { csrfToken } = state0;

      const wp0 = JSON.parse((await requestPanel(port, { reqPath: '/api/wallpaper' })).text);
      assert.deepEqual(wp0, { ok: true, wallpaper: null });

      // Invalid upload returns 400
      const badUpload = await postJson(
        port,
        '/api/wallpaper',
        { csrfToken, dataUrl: 'data:text/plain;base64,aGVsbG8=' },
        { uiToken },
      );
      assert.equal(badUpload.status, 400);
      assert.equal(JSON.parse(badUpload.text).ok, false);

      // Valid upload
      const pngUrl = makeDataUrl('image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 128);
      const okUpload = await postJson(
        port,
        '/api/wallpaper',
        { csrfToken, dataUrl: pngUrl, patch: { bgBlur: 10 } },
        { uiToken },
      );
      assert.equal(okUpload.status, 200);
      const upBody = JSON.parse(okUpload.text);
      assert.equal(upBody.ok, true);
      assert.equal(upBody.wallpaper.mime, 'image/png');
      assert.equal(upBody.config.bgMode, 'wallpaper');
      assert.equal(upBody.config.bgWallpaperId, upBody.wallpaper.id);
      assert.equal(upBody.config.bgBlur, 10);
      assert.equal(wpUpdatedCalls.length, 1);
      assert.equal(cfgUpdatedCalls.length, 1);

      // /api/state exposes wallpaperMeta without base64 dataUrl
      const state1 = JSON.parse((await requestPanel(port, { reqPath: '/api/state' })).text);
      assert.deepEqual(state1.wallpaperMeta, {
        id: upBody.wallpaper.id,
        mime: 'image/png',
        updatedAt: upBody.wallpaper.updatedAt,
      });
      assert.equal('dataUrl' in state1.wallpaperMeta, false);

      // /api/wallpaper returns dataUrl
      const wp1 = JSON.parse((await requestPanel(port, { reqPath: '/api/wallpaper' })).text);
      assert.equal(wp1.ok, true);
      assert.equal(wp1.wallpaper.id, upBody.wallpaper.id);
      assert.equal(wp1.wallpaper.dataUrl, pngUrl);

      // /api/config still rejects bodies > 32KB with 413
      const tooBigForConfig = await postJson(
        port,
        '/api/config',
        { csrfToken, patch: { bgWallpaperId: 'a'.repeat(34 * 1024) } },
        { uiToken },
      );
      assert.equal(tooBigForConfig.status, 413);

      // Clear wallpaper
      const clrRes = await postJson(
        port,
        '/api/wallpaper',
        { csrfToken, clear: true },
        { uiToken },
      );
      assert.equal(clrRes.status, 200);
      const clrBody = JSON.parse(clrRes.text);
      assert.equal(clrBody.ok, true);
      assert.equal(clrBody.wallpaper, null);
      assert.equal(clrBody.config.bgWallpaperId, '');
      assert.equal(clrBody.config.bgMode, 'none');
      assert.equal(readWallpaper(tmpDir), null);
      assert.equal(wpUpdatedCalls.length, 2);
      assert.equal(wpUpdatedCalls[1], null);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('keeps wallpaper strictly in memory during preview mode without invoking disk actions', async () => {
    let diskCalls = 0;
    const server = await startPanelServer({
      port: 0,
      preview: true,
      actions: {
        readConfig: () => {
          diskCalls += 1;
          return sanitizeConfig(DEFAULT_CONFIG);
        },
        writeConfig: () => {
          diskCalls += 1;
          return sanitizeConfig(DEFAULT_CONFIG);
        },
        readWallpaper: () => {
          diskCalls += 1;
          return null;
        },
        writeWallpaper: () => {
          diskCalls += 1;
          return null;
        },
        clearWallpaper: () => {
          diskCalls += 1;
        },
        onWallpaperUpdated: () => {
          diskCalls += 1;
        },
        onConfigUpdated: () => {
          diskCalls += 1;
        },
      },
    });
    servers.push(server);
    const { port } = server.address();

    const state = JSON.parse((await requestPanel(port, { reqPath: '/api/state' })).text);
    const pngUrl = makeDataUrl('image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 64);

    const up = await postJson(port, '/api/wallpaper', {
      csrfToken: state.csrfToken,
      dataUrl: pngUrl,
    });
    assert.equal(up.status, 200);
    const upBody = JSON.parse(up.text);
    assert.equal(upBody.config.bgMode, 'wallpaper');

    const got = JSON.parse((await requestPanel(port, { reqPath: '/api/wallpaper' })).text);
    assert.equal(got.wallpaper.dataUrl, pngUrl);

    const clr = await postJson(port, '/api/wallpaper', {
      csrfToken: state.csrfToken,
      clear: true,
    });
    assert.equal(clr.status, 200);
    assert.equal(JSON.parse(clr.text).config.bgMode, 'none');
    assert.equal(diskCalls, 0);
  });
});

describe('browser/wallpaper-palette', () => {
  it('deterministically clusters dark and light images and derives WCAG-compliant adaptive variables', () => {
    const paletteApi = loadPaletteModule();
    assert.ok(paletteApi);

    const darkPixels = buildSolidRgbaPixels(32, 32, [
      { x0: 0, y0: 0, x1: 32, y1: 32, color: [14, 22, 40] },
      { x0: 6, y0: 6, x1: 18, y1: 18, color: [59, 130, 246] },
      { x0: 18, y0: 10, x1: 28, y1: 24, color: [168, 85, 247] },
      { x0: 4, y0: 20, x1: 14, y1: 28, color: [16, 185, 129] },
    ]);

    const darkPalA = paletteApi.extractPaletteFromPixels(darkPixels, 32, 32);
    const darkPalB = paletteApi.extractPaletteFromPixels(darkPixels, 32, 32);
    assert.deepEqual(darkPalA, darkPalB);
    assert.equal(darkPalA.mode, 'dark');
    for (const key of ['primary', 'secondary', 'surface', 'c1', 'c2', 'c3', 'c4']) {
      assert.match(darkPalA[key], /^#[0-9A-F]{6}$/);
    }

    const lightPixels = buildSolidRgbaPixels(32, 32, [
      { x0: 0, y0: 0, x1: 32, y1: 32, color: [242, 245, 250] },
      { x0: 6, y0: 6, x1: 18, y1: 18, color: [37, 99, 235] },
      { x0: 18, y0: 10, x1: 28, y1: 24, color: [234, 88, 12] },
      { x0: 4, y0: 20, x1: 14, y1: 28, color: [13, 148, 136] },
    ]);

    const lightPalA = paletteApi.extractPaletteFromPixels(lightPixels, 32, 32);
    const lightPalB = paletteApi.extractPaletteFromPixels(lightPixels, 32, 32);
    assert.deepEqual(lightPalA, lightPalB);
    assert.equal(lightPalA.mode, 'light');
    for (const key of ['primary', 'secondary', 'surface', 'c1', 'c2', 'c3', 'c4']) {
      assert.match(lightPalA[key], /^#[0-9A-F]{6}$/);
    }

    for (const [pal, toneMode] of [
      [darkPalA, 'auto'],
      [lightPalA, 'auto'],
      [darkPalA, 'light'],
      [lightPalA, 'dark'],
    ]) {
      const vars = paletteApi.deriveAdaptiveVars(pal, { tintStrength: 75, toneMode });
      assert.ok(paletteApi.contrastRatio(vars.foreground, vars.background) >= 7.0);
      assert.ok(paletteApi.contrastRatio(vars.primary, vars.background) >= 4.5);
      assert.ok(paletteApi.contrastRatio(vars.link, vars.background) >= 4.5);
      assert.ok(paletteApi.contrastRatio(vars.primaryForeground, vars.primary) >= 4.5);
    }
  });
});

describe('UI source hygiene and scene-bg declarations', () => {
  it('ensures settings-drawer.js and sidecars/daemon/ui/app.js contain no emoji characters', () => {
    const uiFiles = [
      path.join(ROOT_DIR, 'src', 'browser', 'settings-drawer.js'),
      path.join(ROOT_DIR, 'sidecars', 'daemon', 'ui', 'app.js'),
    ];
    for (const filePath of uiFiles) {
      const source = fs.readFileSync(filePath, 'utf8');
      const matches = source.match(/\p{Extended_Pictographic}/gu);
      assert.equal(matches, null, `Expected no emoji in ${path.relative(ROOT_DIR, filePath)}, found: ${matches}`);
    }
  });

  it('verifies scene-bg.js exports createSceneBg, declares washi, eclipse, and impasto scenes, and omits removed legacy shaders', () => {
    const sceneBgPath = path.join(ROOT_DIR, 'src', 'browser', 'scene-bg.js');
    const source = fs.readFileSync(sceneBgPath, 'utf8');
    const sandbox = { __modules: {} };
    vm.runInNewContext(source, sandbox, { filename: 'scene-bg.js' });

    assert.equal(typeof sandbox.__modules.createSceneBg, 'function');

    const exportedValues = Object.values(sandbox.__modules).filter((v) => v && typeof v === 'object');
    const exportedKeys = new Set(
      exportedValues.flatMap((v) => (Array.isArray(v) ? v : Object.keys(v))),
    );

    for (const scene of ['washi', 'eclipse', 'impasto']) {
      const inExports = exportedKeys.has(scene);
      const inShaderBodies = new RegExp(`^\\s*['"]?${scene}['"]?\\s*:`, 'm').test(source);
      assert.ok(
        inExports || inShaderBodies,
        `Expected scene-bg.js to declare or export scene "${scene}"`,
      );
    }

    for (const removed of ['nebula', 'aurora', 'liquid', 'waves', 'particles']) {
      assert.equal(exportedKeys.has(removed), false, `Expected scene-bg.js not to export "${removed}"`);
      assert.equal(
        new RegExp(`^\\s*['"]?${removed}['"]?\\s*:`, 'm').test(source),
        false,
        `Expected scene-bg.js not to declare "${removed}" scene`,
      );
    }
  });

  it('removes 动态着色器 option and shader sub-controls while preserving SHOWCASE_THEMES and wallpaper palette extraction', () => {
    const uiFiles = [
      path.join(ROOT_DIR, 'src', 'browser', 'settings-drawer.js'),
      path.join(ROOT_DIR, 'sidecars', 'daemon', 'ui', 'app.js'),
    ];
    for (const filePath of uiFiles) {
      const source = fs.readFileSync(filePath, 'utf8');
      assert.equal(source.includes('动态着色器'), false, `Expected no 动态着色器 option in ${path.relative(ROOT_DIR, filePath)}`);
      assert.equal(/\{\s*id:\s*['"]shader['"]/.test(source), false, `Expected no shader bgMode entry in ${path.relative(ROOT_DIR, filePath)}`);
      assert.equal(source.includes('buildShaderCards'), false, `Expected buildShaderCards removed from ${path.relative(ROOT_DIR, filePath)}`);
      assert.equal(source.includes('BG_SHADERS'), false, `Expected BG_SHADERS removed from ${path.relative(ROOT_DIR, filePath)}`);
      assert.ok(source.includes('SHOWCASE_THEMES'), `Expected SHOWCASE_THEMES preserved in ${path.relative(ROOT_DIR, filePath)}`);
      assert.ok(source.includes('AgyTheme 示例主题'), `Expected AgyTheme showcase group preserved in ${path.relative(ROOT_DIR, filePath)}`);
      assert.ok(source.includes('compressImageFile'), `Expected wallpaper compression & palette extraction preserved in ${path.relative(ROOT_DIR, filePath)}`);
      assert.ok(source.includes('bgAutoPalette'), `Expected bgAutoPalette preserved in ${path.relative(ROOT_DIR, filePath)}`);
      assert.ok(source.includes('bgOpacity'), `Expected bgOpacity preserved in ${path.relative(ROOT_DIR, filePath)}`);
      assert.ok(source.includes('bgBlur'), `Expected bgBlur preserved in ${path.relative(ROOT_DIR, filePath)}`);
    }
  });

  it('keeps trimmed SHOWCASE_THEMES (starvault only) and THEMES (7 items) synchronized across drawer and panel UI', () => {
    const uiFiles = [
      path.join(ROOT_DIR, 'src', 'browser', 'settings-drawer.js'),
      path.join(ROOT_DIR, 'sidecars', 'daemon', 'ui', 'app.js'),
    ];
    const expectedThemes = ['obsidian', 'warm', 'light', 'midnight', 'forest', 'paper', 'starvault'];

    for (const filePath of uiFiles) {
      const rel = path.relative(ROOT_DIR, filePath);
      const source = fs.readFileSync(filePath, 'utf8');

      const showcaseMatch = source.match(/(?:var|const)\s+SHOWCASE_THEMES\s*=\s*\[([\s\S]*?)\];/);
      assert.ok(showcaseMatch, `Expected SHOWCASE_THEMES declaration in ${rel}`);
      const showcaseIds = [...showcaseMatch[1].matchAll(/\bid:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
      assert.deepEqual(showcaseIds, ['starvault'], `Expected SHOWCASE_THEMES in ${rel} to only include starvault`);

      const themesMatch = source.match(/(?:var|const)\s+THEMES\s*=\s*\[([\s\S]*?)\];/);
      assert.ok(themesMatch, `Expected THEMES declaration in ${rel}`);
      const themeIds = [...themesMatch[1].matchAll(/\bid:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
      assert.equal(themeIds.length, 7, `Expected THEMES in ${rel} to contain 7 entries`);
      assert.deepEqual(themeIds, expectedThemes, `Unexpected THEMES list in ${rel}`);
    }
  });
});

describe('seamless background surface pass-through & feathered scrim regressions', () => {
  it('surfaces.css eliminates inset sheet box seams, enables Layer-1 pass-through, prevents sidebar double-darkening, and preserves Browser-Hole & Layer-2 protections', () => {
    const surfacesCss = fs.readFileSync(path.join(ROOT_DIR, 'src', 'browser', 'skin', 'surfaces.css'), 'utf8');
    const section9Start = surfacesCss.indexOf('9. Layer-1 Translucent Scene Surfaces & Layer-2 Readability Protection');
    assert.ok(section9Start > 0, 'Expected Section 9 header in surfaces.css');
    const section9 = surfacesCss.slice(section9Start);

    // 1. Inset seams & split dividers stripped under [data-guise-bg-active="1"]
    assert.match(section9, /html\[data-agy-guise="1"\]\[data-guise-bg-active="1"\]\s+\.agy-inset-shell[^{]*\{[^}]*--card-edge:\s*transparent\s*!important;/);
    assert.match(section9, /--sash-line:\s*transparent\s*!important;/);
    assert.match(section9, /\[data-testid="sidebar-split"\]\s*>\s*div:nth-child\(2\)/);

    // 2. Full Layer-1 transparent pass-through selectors under [data-guise-bg-active="1"]
    for (const requiredSelector of [
      '[data-main-content-body]',
      '[data-side-panel-body]',
      '[data-tiling-pane]',
      '[data-pane-id]',
      '[data-testid="conversation-view"]',
      '[data-testid="autoscroll-viewport"]',
      '.bg-sidebar .bg-sidebar',
      '[data-testid="conversation-list-sidebar"] .bg-sidebar',
    ]) {
      assert.ok(
        section9.includes(requiredSelector),
        `Expected Section 9 of surfaces.css to include ${requiredSelector}`,
      );
    }

    // 3. Browser-Hole iron rule preserved on Section 9 rules
    assert.ok(section9.includes('[data-has-browser-hole="true"]'));
    assert.ok(section9.includes('[data-browser-hole]:not([data-browser-hole="false"])'));

    // 4. Layer-2 readability protections preserved under [data-guise-bg-active="1"]
    for (const protectedSelector of [
      '.monaco-editor',
      '.xterm',
      'pre > div:is(.border, .bg-muted)',
      '[role="dialog"]',
      '.surface-composer-card',
      '[data-testid="queued-messages-card"]',
      '[data-floating-ui-portal]',
      '.sticky.top-0.bg-background',
    ]) {
      assert.ok(
        section9.includes(protectedSelector),
        `Expected Section 9 of surfaces.css to protect ${protectedSelector}`,
      );
    }
  });

  it('effects.css and runtime.js drive single-layer feathered scrim variables (--guise-reading-veil & --guise-edge-veil)', () => {
    const effectsCss = fs.readFileSync(path.join(ROOT_DIR, 'src', 'browser', 'skin', 'effects.css'), 'utf8');
    const runtimeJs = fs.readFileSync(path.join(ROOT_DIR, 'src', 'browser', 'runtime.js'), 'utf8');

    const scrimMatch = effectsCss.match(/html\[data-agy-guise="1"\]\s+\.agy-guise-bg-scrim\s*\{([^}]*)\}/);
    assert.ok(scrimMatch, 'Expected .agy-guise-bg-scrim rule in effects.css');
    assert.ok(scrimMatch[1].includes('--guise-reading-veil'));
    assert.ok(scrimMatch[1].includes('--guise-surface-alpha'));
    assert.ok(scrimMatch[1].includes('--guise-edge-veil'));

    assert.ok(runtimeJs.includes("'--guise-reading-veil'"));
    assert.ok(runtimeJs.includes("'--guise-edge-veil'"));
    assert.match(runtimeJs, /setBoth\('--guise-reading-veil'/);
    assert.match(runtimeJs, /setBoth\('--guise-edge-veil'/);
    assert.match(runtimeJs, /setBoth\('--guise-surface-alpha'/);
    assert.match(runtimeJs, /setBoth\('--guise-sidebar-alpha'/);
    assert.ok(runtimeJs.includes("'--guise-side-panel-alpha'"));
    assert.match(runtimeJs, /setBoth\('--guise-side-panel-alpha'/);
  });

  it('surfaces.css applies single-layer frosted glass to single and multi-split Side Pages while excluding Browser-Hole and main conversation', () => {
    const surfacesCss = fs.readFileSync(path.join(ROOT_DIR, 'src', 'browser', 'skin', 'surfaces.css'), 'utf8');
    const runtimeJs = fs.readFileSync(path.join(ROOT_DIR, 'src', 'browser', 'runtime.js'), 'utf8');

    // runtime.js declares and cleans up --guise-side-panel-alpha via ROOT_STYLE_PROPS
    const rootPropsMatch = runtimeJs.match(/var ROOT_STYLE_PROPS\s*=\s*\[([\s\S]*?)\]/);
    assert.ok(rootPropsMatch, 'Expected ROOT_STYLE_PROPS array in runtime.js');
    assert.ok(rootPropsMatch[1].includes("'--guise-side-panel-alpha'"));
    assert.match(runtimeJs, /var sidePanelAlpha\s*=\s*Math\.max\(0\.36,\s*Math\.min\(0\.86,\s*surfaceAlpha \* 0\.78 \+ 0\.26\)\)/);

    const section9eStart = surfacesCss.indexOf('/* 9e. Frosted Glass Side Pages');
    assert.ok(section9eStart > 0, 'Expected Section 9e header in surfaces.css');
    const section9e = surfacesCss.slice(section9eStart);

    // Covers single leaf [data-side-panel-body], nested [data-tiling-pane]/[data-pane-id], sibling [data-split-panes] panes, and [data-side-panel-strip]
    for (const requiredPattern of [
      'html[data-agy-guise="1"][data-guise-bg-active="1"]',
      '[data-side-panel-body]:not(:has([data-tiling-pane], [data-pane-id]))',
      '[data-side-panel-body] [data-tiling-pane]:not(:has([data-tiling-pane]))',
      '[data-side-panel-body] [data-pane-id]:not([data-tiling-pane] [data-pane-id]):not(:has([data-pane-id]))',
      '[data-split-panes] [data-tiling-pane]:not(:has([data-main-content-body], [data-testid="conversation-view"], [data-agy-guise-conv-seat="1"], [data-side-panel-body], [data-tiling-pane]))',
      '[data-side-panel-strip]',
      '[data-split-sash]',
      '--guise-side-panel-alpha',
      'backdrop-filter: blur(var(--guise-blur, 16px))',
      'border-radius: var(--guise-r-sm, 8px)',
    ]) {
      assert.ok(
        section9e.includes(requiredPattern),
        `Expected Section 9e of surfaces.css to include ${requiredPattern}`,
      );
    }

    // Excludes Browser-Hole (self, descendants, and ancestors) and main conversation selectors
    assert.ok(section9e.includes(':not([data-has-browser-hole="true"])'));
    assert.ok(section9e.includes(':not([data-browser-hole]:not([data-browser-hole="false"]))'));
    assert.ok(section9e.includes(':not(:has([data-has-browser-hole="true"], [data-browser-hole]:not([data-browser-hole="false"])))'));
    assert.ok(section9e.includes(':not([data-has-browser-hole="true"] *)'));
    assert.ok(section9e.includes(':not([data-main-content-body])'));
    assert.ok(section9e.includes(':not([data-testid="conversation-view"])'));
    assert.ok(section9e.includes(':not([data-agy-guise-conv-seat="1"])'));
  });

  it('surfaces.css reserves right clearance on hovered/selected sidebar row titles so text never overlaps action icons', () => {
    const surfacesCss = fs.readFileSync(path.join(ROOT_DIR, 'src', 'browser', 'skin', 'surfaces.css'), 'utf8');
    assert.match(
      surfacesCss,
      /\[data-testid="conversation-row-sidebar"\][\s\S]*?:is\(\.truncate,\s*\.text-ellipsis,\s*\.overflow-hidden\.whitespace-nowrap\)[\s\S]*?margin-right:\s*32px\s*!important;[\s\S]*?max-width:\s*calc\(100%\s*-\s*32px\)\s*!important;/,
    );
  });
});
