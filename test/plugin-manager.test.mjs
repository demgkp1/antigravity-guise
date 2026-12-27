import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { stripBom } from '../src/config/store.mjs';
import {
  PROTECTED_DIR_NAMES,
  assertNoSymlinkPath,
  assertSafeTargetDir,
  installPlugin,
  uninstallPlugin,
} from '../src/installer/plugin-manager.mjs';

const REPO_ROOT = path.resolve('.');

describe('installer/plugin-manager', () => {
  it('installs runtime files cleanly and atomically updates BOM-prefixed config.json while preserving existing entries', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-pm-'));
    try {
      const geminiDir = path.join(tmpRoot, '.gemini');
      const configDir = path.join(geminiDir, 'config');
      const configFile = path.join(configDir, 'config.json');
      fs.mkdirSync(configDir, { recursive: true });

      const initialConfig = {
        userSettings: { telemetry: false, locale: 'zh-CN' },
        plugins: {
          'antigravity-pulse': { enabled: true, custom: 'keep-me' },
        },
        sidecars: {
          'antigravity-pulse/server': { autoStart: true },
        },
      };
      fs.writeFileSync(configFile, `\uFEFF${JSON.stringify(initialConfig, null, 2)}`, 'utf8');

      const res = await installPlugin({
        geminiDir,
        sourceDir: REPO_ROOT,
      });

      assert.equal(res.ok, true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'package.json')), true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'plugin.json')), true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'assets', 'logo.svg')), true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'sidecars', 'daemon', 'sidecar.json')), true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'sidecars', 'daemon', 'main.mjs')), true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'src', 'daemon', 'index.mjs')), true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'bin', 'agy-guise.mjs')), true);
      assert.equal(fs.existsSync(path.join(res.targetDir, 'test')), false);

      const updated = JSON.parse(stripBom(fs.readFileSync(configFile, 'utf8')));
      assert.deepEqual(updated.userSettings, initialConfig.userSettings);
      assert.deepEqual(updated.plugins['antigravity-pulse'], initialConfig.plugins['antigravity-pulse']);
      assert.deepEqual(updated.plugins['agy-guise'], { enabled: true });
      assert.deepEqual(updated.sidecars, initialConfig.sidecars);

      // Add a sidecar registration to verify uninstall cleans both plugins and sidecars
      updated.sidecars['agy-guise/daemon'] = { enabled: true };
      fs.writeFileSync(configFile, JSON.stringify(updated, null, 2), 'utf8');

      const uninst = await uninstallPlugin({
        geminiDir,
        sourceDir: REPO_ROOT,
        skipCdpTeardown: true,
      });

      assert.equal(uninst.ok, true);
      assert.equal(fs.existsSync(res.targetDir), false);

      const after = JSON.parse(stripBom(fs.readFileSync(configFile, 'utf8')));
      assert.deepEqual(after.userSettings, initialConfig.userSettings);
      assert.deepEqual(after.plugins['antigravity-pulse'], initialConfig.plugins['antigravity-pulse']);
      assert.equal('agy-guise' in after.plugins, false);
      assert.equal('agy-guise/daemon' in after.sidecars, false);
      assert.deepEqual(after.sidecars['antigravity-pulse/server'], { autoStart: true });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('rejects protected directory names and invalid parent targets', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-protect-'));
    try {
      const pluginsRoot = path.join(tmpRoot, '.gemini', 'config', 'plugins');
      fs.mkdirSync(pluginsRoot, { recursive: true });

      for (const name of PROTECTED_DIR_NAMES) {
        assert.throws(
          () => assertSafeTargetDir(path.join(pluginsRoot, name), pluginsRoot),
          /protected directory/i,
        );
      }

      assert.throws(
        () => assertSafeTargetDir(path.join(tmpRoot, '.gemini'), tmpRoot),
        /protected/i,
      );
      assert.throws(
        () => assertSafeTargetDir(path.join(tmpRoot, '.gemini', 'config'), path.join(tmpRoot, '.gemini')),
        /protected/i,
      );
      assert.throws(
        () => assertSafeTargetDir(pluginsRoot, pluginsRoot),
        /protected root directory/i,
      );
      const customParent = path.join(tmpRoot, 'custom-parent');
      assert.throws(
        () => assertSafeTargetDir(customParent, customParent),
        /strict descendant/i,
      );
      assert.throws(
        () => assertSafeTargetDir(path.join(tmpRoot, 'outside'), pluginsRoot),
        /strict descendant/i,
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('rejects symbolic link paths during assertNoSymlinkPath and installPlugin', async (t) => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-symlink-'));
    try {
      const realTarget = path.join(tmpRoot, 'real-dir');
      const linkPath = path.join(tmpRoot, 'linked-gemini');
      fs.mkdirSync(realTarget, { recursive: true });

      const linkType = process.platform === 'win32' ? 'junction' : 'dir';
      try {
        fs.symlinkSync(realTarget, linkPath, linkType);
      } catch (err) {
        if (err?.code === 'EPERM') {
          t.skip('Symlink creation requires elevated permissions in this environment');
          return;
        }
        throw err;
      }

      assert.throws(() => assertNoSymlinkPath(path.join(linkPath, 'config', 'plugins')), /symbolic link/i);

      await assert.rejects(
        () =>
          installPlugin({
            geminiDir: linkPath,
            sourceDir: REPO_ROOT,
          }),
        /symbolic link/i,
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('performs in-place upgrade, prunes stale files, updates plugin.json, and retains config.json entries', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-upgrade-'));
    try {
      const geminiDir = path.join(tmpRoot, '.gemini');
      const configDir = path.join(geminiDir, 'config');
      const configFile = path.join(configDir, 'config.json');
      const targetDir = path.join(configDir, 'plugins', 'agy-guise');

      fs.mkdirSync(path.join(targetDir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(targetDir, 'legacy'), { recursive: true });

      const oldPluginJson = JSON.stringify({ name: 'agy-guise', version: '0.1.0' });
      fs.writeFileSync(path.join(targetDir, 'plugin.json'), oldPluginJson, 'utf8');
      fs.writeFileSync(path.join(targetDir, 'src', 'stale-old-file.mjs'), '// stale\n', 'utf8');
      fs.writeFileSync(path.join(targetDir, 'legacy', 'old.mjs'), '// legacy\n', 'utf8');

      fs.writeFileSync(
        configFile,
        JSON.stringify(
          {
            plugins: {
              'agy-guise': { enabled: true, customKeep: 'yes' },
            },
          },
          null,
          2,
        ),
        'utf8',
      );

      const res = await installPlugin({
        geminiDir,
        sourceDir: REPO_ROOT,
      });

      assert.equal(res.ok, true);
      assert.equal(fs.existsSync(path.join(targetDir, 'src', 'stale-old-file.mjs')), false);
      assert.equal(fs.existsSync(path.join(targetDir, 'legacy', 'old.mjs')), false);
      assert.equal(fs.existsSync(path.join(targetDir, 'legacy')), false);

      const expectedPluginJson = fs.readFileSync(path.join(REPO_ROOT, 'plugin.json'), 'utf8');
      const actualPluginJson = fs.readFileSync(path.join(targetDir, 'plugin.json'), 'utf8');
      assert.equal(actualPluginJson, expectedPluginJson);
      assert.notEqual(actualPluginJson, oldPluginJson);

      assert.equal(fs.existsSync(path.join(targetDir, 'package.json')), true);
      assert.equal(fs.existsSync(path.join(targetDir, 'plugin.json')), true);
      assert.equal(fs.existsSync(path.join(targetDir, 'assets', 'logo.svg')), true);
      assert.equal(fs.existsSync(path.join(targetDir, 'sidecars', 'daemon', 'sidecar.json')), true);
      assert.equal(fs.existsSync(path.join(targetDir, 'sidecars', 'daemon', 'main.mjs')), true);
      assert.equal(fs.existsSync(path.join(targetDir, 'src', 'daemon', 'index.mjs')), true);
      assert.equal(fs.existsSync(path.join(targetDir, 'bin', 'agy-guise.mjs')), true);

      const updatedConfig = JSON.parse(stripBom(fs.readFileSync(configFile, 'utf8')));
      assert.deepEqual(updatedConfig.plugins['agy-guise'], { enabled: true, customKeep: 'yes' });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('rejects invalid sourceDir without modifying existing targetDir/plugin.json', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-invalid-src-'));
    try {
      const geminiDir = path.join(tmpRoot, '.gemini');
      const targetDir = path.join(geminiDir, 'config', 'plugins', 'agy-guise');
      const invalidSourceDir = path.join(tmpRoot, 'invalid-source');

      fs.mkdirSync(targetDir, { recursive: true });
      fs.mkdirSync(invalidSourceDir, { recursive: true });

      const existingPluginJson = JSON.stringify({ name: 'agy-guise', version: '0.1.0' });
      const targetPluginPath = path.join(targetDir, 'plugin.json');
      fs.writeFileSync(targetPluginPath, existingPluginJson, 'utf8');

      await assert.rejects(
        () =>
          installPlugin({
            geminiDir,
            sourceDir: invalidSourceDir,
          }),
        /Missing required plugin entry/i,
      );

      assert.equal(fs.readFileSync(targetPluginPath, 'utf8'), existingPluginJson);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
