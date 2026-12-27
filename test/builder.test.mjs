import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import {
  BINDING_NAME,
  TEARDOWN_EXPRESSION,
  buildInjectionBundle,
  loadBrowserSources,
} from '../src/daemon/builder.mjs';
import { DEFAULT_CONFIG } from '../src/config/store.mjs';

function createMockBrowserTree(rootDir) {
  const files = {
    'src/browser/skin/tokens.css': ':root { --agy-bg: #0f1115; }',
    'src/browser/skin/surfaces.css': '.agy-surface { background: var(--agy-bg); }',
    'src/browser/skin/effects.css': '.agy-rim { outline: 1px solid #3b82f6; }',
    'src/browser/pulse-skinner.js': '__modules.pulse = true;',
    'src/browser/dual-mascot-rig.js': '__modules.dualMascotRig = true;',
    'src/browser/gemini-pet-rig.js': '__modules.geminiPetRig = true;',
    'src/browser/mascot.js': '__modules.mascot = true;',
    'src/browser/wallpaper-palette.js': '__modules.wallpaperPalette = true;',
    'src/browser/scene-bg.js': '__modules.sceneBg = true;',
    'src/browser/aura.js': '__modules.aura = true;',
    'src/browser/ripple-field.js': '__modules.rippleField = true;',
    'src/browser/stream-feather.js': '__modules.streamFeather = true;',
    'src/browser/turn-smooth-scroll.js': '__modules.turnSmoothScroll = true;',
    'src/browser/settings-drawer.js': '__modules.drawer = true;',
    'src/browser/runtime.js': `
      __AGY_GUISE_BOOTSTRAP__.__result = {
        status: 'injected',
        codeHash: __AGY_GUISE_BOOTSTRAP__.codeHash,
        bindingName: __AGY_GUISE_BOOTSTRAP__.bindingName,
        theme: __AGY_GUISE_BOOTSTRAP__.config.theme,
        modules: Object.keys(__modules),
      };
    `,
  };

  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(rootDir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
}

describe('builder', () => {
  it('produces deterministic codeHash and valid runnable IIFE expression', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-builder-'));
    try {
      createMockBrowserTree(tmpDir);

      const s1 = loadBrowserSources(tmpDir);
      const s2 = loadBrowserSources(tmpDir);
      assert.equal(s1.codeHash, s2.codeHash);
      assert.match(s1.codeHash, /^[0-9a-f]{12}$/);

      const b1 = buildInjectionBundle(DEFAULT_CONFIG, { rootDir: tmpDir });
      const b2 = buildInjectionBundle({ ...DEFAULT_CONFIG, theme: 'warm' }, { rootDir: tmpDir });
      assert.equal(b1.codeHash, b2.codeHash);
      assert.equal(b1.bindingName, BINDING_NAME);

      // Must parse cleanly with new Function(...)
      const fn = new Function(b1.expression);
      assert.equal(typeof fn, 'function');

      // Evaluate inside vm to verify bootstrap payload and module execution order
      const result = JSON.parse(JSON.stringify(vm.runInNewContext(b1.expression, {})));
      assert.deepEqual(result, {
        status: 'injected',
        codeHash: b1.codeHash,
        bindingName: BINDING_NAME,
        theme: 'obsidian',
        modules: [
          'pulse',
          'dualMascotRig',
          'geminiPetRig',
          'mascot',
          'wallpaperPalette',
          'sceneBg',
          'aura',
          'rippleField',
          'streamFeather',
          'turnSmoothScroll',
          'drawer',
        ],
      });

      // Verify bundled JS file markers preserve runtime.js last after all submodules
      const markers = [
        '// --- src/browser/pulse-skinner.js ---',
        '// --- src/browser/dual-mascot-rig.js ---',
        '// --- src/browser/gemini-pet-rig.js ---',
        '// --- src/browser/mascot.js ---',
        '// --- src/browser/wallpaper-palette.js ---',
        '// --- src/browser/scene-bg.js ---',
        '// --- src/browser/aura.js ---',
        '// --- src/browser/ripple-field.js ---',
        '// --- src/browser/stream-feather.js ---',
        '// --- src/browser/turn-smooth-scroll.js ---',
        '// --- src/browser/settings-drawer.js ---',
        '// --- src/browser/runtime.js ---',
      ];
      let prevIdx = -1;
      for (const marker of markers) {
        const idx = b1.expression.indexOf(marker);
        assert.notEqual(idx, -1, `Missing bundle marker: ${marker}`);
        assert.ok(idx > prevIdx, `Out-of-order bundle marker: ${marker}`);
        prevIdx = idx;
      }

      // Source change updates codeHash (including new browser modules)
      fs.writeFileSync(
        path.join(tmpDir, 'src/browser/ripple-field.js'),
        '__modules.rippleField = "v2";',
        'utf8',
      );
      const s3 = loadBrowserSources(tmpDir);
      assert.notEqual(s3.codeHash, s1.codeHash);

      fs.writeFileSync(
        path.join(tmpDir, 'src/browser/stream-feather.js'),
        '__modules.streamFeather = "v2";',
        'utf8',
      );
      const s4 = loadBrowserSources(tmpDir);
      assert.notEqual(s4.codeHash, s3.codeHash);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('escapes </script> and line separators in embedded bootstrap JSON', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-escape-'));
    try {
      createMockBrowserTree(tmpDir);
      fs.writeFileSync(
        path.join(tmpDir, 'src/browser/skin/effects.css'),
        '/* </script>\u2028\u2029 */',
        'utf8',
      );

      const bundle = buildInjectionBundle(DEFAULT_CONFIG, { rootDir: tmpDir });
      assert.equal(bundle.expression.includes('</script>'), false);
      assert.equal(bundle.expression.includes('\u2028'), false);
      assert.equal(bundle.expression.includes('\u2029'), false);
      assert.doesNotThrow(() => new Function(bundle.expression));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('TEARDOWN_EXPRESSION invokes destroy() and removes window.__agyGuise', () => {
    let destroyed = false;
    const context = {
      window: {
        __agyGuise: {
          destroy() {
            destroyed = true;
          },
        },
      },
    };

    const res = JSON.parse(JSON.stringify(vm.runInNewContext(TEARDOWN_EXPRESSION, context)));
    assert.deepEqual(res, { removed: true });
    assert.equal(destroyed, true);
    assert.equal('__agyGuise' in context.window, false);

    // Idempotent when __agyGuise is already absent
    const resAgain = JSON.parse(JSON.stringify(vm.runInNewContext(TEARDOWN_EXPRESSION, context)));
    assert.deepEqual(resAgain, { removed: true });
  });

  it('embeds defaultConfig in bootstrap with keys matching DEFAULT_CONFIG', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-defaultcfg-'));
    try {
      createMockBrowserTree(tmpDir);
      fs.writeFileSync(
        path.join(tmpDir, 'src/browser/runtime.js'),
        `
          __AGY_GUISE_BOOTSTRAP__.__result = {
            hasDefaultConfig: Boolean(__AGY_GUISE_BOOTSTRAP__.defaultConfig),
            defaultConfig: __AGY_GUISE_BOOTSTRAP__.defaultConfig,
          };
        `,
        'utf8',
      );

      const bundle = buildInjectionBundle({ theme: 'warm', chatFontScale: 110 }, { rootDir: tmpDir });
      const result = JSON.parse(JSON.stringify(vm.runInNewContext(bundle.expression, {})));
      assert.equal(result.hasDefaultConfig, true);
      assert.deepEqual(Object.keys(result.defaultConfig).sort(), Object.keys(DEFAULT_CONFIG).sort());
      assert.deepEqual(result.defaultConfig, DEFAULT_CONFIG);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
