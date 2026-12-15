import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_CHECK_INTERVAL_MS,
  DEFAULT_REPO,
  applyReleaseUpdate,
  checkLatestRelease,
  compareSemver,
  createUpdateManager,
  parseSha256Sums,
} from '../src/installer/updater.mjs';

function makeTmpDir(prefix = 'agy-guise-updater-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').toLowerCase();
}

function expectedArchiveName() {
  return process.platform === 'win32' ? 'agy-guise.zip' : 'agy-guise.tar.gz';
}

describe('installer/updater', () => {
  it('exports default repo and check interval constants', () => {
    assert.equal(DEFAULT_REPO, 'demgkp1/antigravity-guise');
    assert.equal(DEFAULT_CHECK_INTERVAL_MS, 12 * 60 * 60 * 1000);
  });

  it('compares semver strings with v-prefix and prerelease rules', () => {
    assert.equal(compareSemver('v1.2.3', '1.2.3'), 0);
    assert.equal(compareSemver('0.3.0', '0.2.0'), 1);
    assert.equal(compareSemver('0.2.0', '0.3.0'), -1);
    assert.equal(compareSemver('1.10.0', '1.2.0'), 1);
    assert.equal(compareSemver('1.0.0-alpha', '1.0.0'), -1);
    assert.equal(compareSemver('1.0.0', '1.0.0-rc.1'), 1);
    assert.equal(compareSemver('1.0.0-alpha.2', '1.0.0-alpha.10'), -1);
    assert.equal(compareSemver('1.0.0-1', '1.0.0-alpha'), -1);
    assert.equal(compareSemver('1.0.0-alpha.1', '1.0.0-beta'), -1);
  });

  it('parses SHA256SUMS.txt entries cleanly and normalizes lowercase', () => {
    const hashA = 'A'.repeat(64);
    const hashB = 'b'.repeat(64);
    const sums = [
      `${hashA}  ./agy-guise.zip`,
      `${hashB} *agy-guise.tar.gz`,
      `short  bad-file.zip`,
    ].join('\r\n');

    assert.equal(parseSha256Sums(sums, 'agy-guise.zip'), 'a'.repeat(64));
    assert.equal(parseSha256Sums(sums, 'agy-guise.tar.gz'), 'b'.repeat(64));
    assert.equal(parseSha256Sums(sums, 'bad-file.zip'), null);
    assert.equal(parseSha256Sums(sums, 'missing.zip'), null);
  });

  it('checks latest release via GitHub API and truncates long release notes', async () => {
    const longBody = `# Release v0.3.0\n\n${'Feature improvements and bug fixes. '.repeat(20)}`;
    const calls = [];
    const fetchFn = async (url, init) => {
      calls.push({ url, init });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v0.3.0',
          html_url: 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.3.0',
          body: longBody,
          published_at: '2026-12-01T10:00:00Z',
        }),
      };
    };

    const res = await checkLatestRelease({
      currentVersion: '0.2.0',
      fetchFn,
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.github.com/repos/demgkp1/antigravity-guise/releases/latest');
    assert.equal(calls[0].init.headers.Accept, 'application/vnd.github+json');
    assert.equal(res.currentVersion, '0.2.0');
    assert.equal(res.latestVersion, '0.3.0');
    assert.equal(res.tag, 'v0.3.0');
    assert.equal(res.hasUpdate, true);
    assert.equal(res.releaseUrl, 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.3.0');
    assert.equal(res.publishedAt, '2026-12-01T10:00:00Z');
    assert.ok(res.releaseNotes.length <= 320);
    assert.ok(res.releaseNotes.endsWith('...'));
    assert.ok(res.checkedAt > 0);
  });

  it('falls back to GitHub web redirect when API returns 403 rate limit', async () => {
    const calls = [];
    const fetchFn = async (url, init) => {
      calls.push({ url, init });
      if (url.startsWith('https://api.github.com/')) {
        return { ok: false, status: 403 };
      }
      return {
        ok: false,
        status: 302,
        headers: new Headers({
          location: 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.4.1',
        }),
      };
    };

    const res = await checkLatestRelease({
      currentVersion: '0.2.0',
      fetchFn,
    });

    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, 'https://github.com/demgkp1/antigravity-guise/releases/latest');
    assert.equal(calls[1].init.redirect, 'manual');
    assert.equal(res.latestVersion, '0.4.1');
    assert.equal(res.tag, 'v0.4.1');
    assert.equal(res.hasUpdate, true);
    assert.equal(res.releaseUrl, 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.4.1');
  });

  it('verifies SHA256, extracts archive, calls installPlugin, and cleans temp dir', async () => {
    const tmpRoot = makeTmpDir();
    try {
      const archiveName = expectedArchiveName();
      const archiveBytes = Buffer.from('mock-release-archive-bytes');
      const validHash = sha256Hex(archiveBytes);
      const sumsText = `${validHash}  ${archiveName}\n`;

      const fetchFn = async (url) => {
        if (url.endsWith(`/${archiveName}`)) {
          return {
            ok: true,
            status: 200,
            headers: new Headers({ 'content-length': String(archiveBytes.length) }),
            arrayBuffer: async () => archiveBytes,
          };
        }
        if (url.endsWith('/SHA256SUMS.txt')) {
          return {
            ok: true,
            status: 200,
            arrayBuffer: async () => Buffer.from(sumsText, 'utf8'),
          };
        }
        throw new Error(`Unexpected URL: ${url}`);
      };

      let extractedRootParent = '';
      const extractFn = async ({ archivePath, extractDir }) => {
        assert.equal(fs.existsSync(archivePath), true);
        extractedRootParent = path.dirname(extractDir);
        const nested = path.join(extractDir, 'agy-guise');
        fs.mkdirSync(path.join(nested, 'bin'), { recursive: true });
        fs.writeFileSync(path.join(nested, 'bin', 'agy-guise.mjs'), '// cli\n', 'utf8');
        fs.writeFileSync(
          path.join(nested, 'package.json'),
          JSON.stringify({ name: 'agy-guise', version: '0.3.0' }),
          'utf8',
        );
      };

      const installCalls = [];
      const geminiDir = path.join(tmpRoot, '.gemini');
      const dataDir = path.join(tmpRoot, 'data');
      const installFn = async (opts) => {
        installCalls.push(opts);
        assert.equal(fs.existsSync(path.join(opts.sourceDir, 'package.json')), true);
        assert.equal(opts.sourceDir.endsWith(path.join('extract', 'agy-guise')), true);
        return { ok: true, targetDir: path.join(geminiDir, 'config', 'plugins', 'agy-guise') };
      };

      const result = await applyReleaseUpdate({
        tag: 'v0.3.0',
        currentVersion: '0.2.0',
        geminiDir,
        dataDir,
        fetchFn,
        extractFn,
        installFn,
      });

      assert.equal(result.ok, true);
      assert.equal(result.previousVersion, '0.2.0');
      assert.equal(result.version, '0.3.0');
      assert.equal(result.tag, 'v0.3.0');
      assert.equal(result.targetDir, path.join(geminiDir, 'config', 'plugins', 'agy-guise'));
      assert.equal(installCalls.length, 1);
      assert.equal(installCalls[0].geminiDir, geminiDir);
      assert.equal(installCalls[0].dataDir, dataDir);
      assert.equal(fs.existsSync(extractedRootParent), false);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('rejects SHA256 mismatch and missing checksum without calling installFn', async () => {
    const archiveName = expectedArchiveName();
    const archiveBytes = Buffer.from('corrupted-archive');
    let installed = false;
    const installFn = async () => {
      installed = true;
      return { ok: true, targetDir: '/unused' };
    };

    const mismatchFetch = async (url) => {
      if (url.endsWith(`/${archiveName}`)) {
        return { ok: true, status: 200, arrayBuffer: async () => archiveBytes };
      }
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => Buffer.from(`${'0'.repeat(64)}  ${archiveName}\n`, 'utf8'),
      };
    };

    await assert.rejects(
      () =>
        applyReleaseUpdate({
          targetVersion: '0.3.0',
          currentVersion: '0.2.0',
          fetchFn: mismatchFetch,
          extractFn: async () => {},
          installFn,
        }),
      /checksum mismatch/i,
    );
    assert.equal(installed, false);

    const missingFetch = async (url) => {
      if (url.endsWith(`/${archiveName}`)) {
        return { ok: true, status: 200, arrayBuffer: async () => archiveBytes };
      }
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => Buffer.from(`${'f'.repeat(64)}  other-file.tar.gz\n`, 'utf8'),
      };
    };

    await assert.rejects(
      () =>
        applyReleaseUpdate({
          targetVersion: '0.3.0',
          currentVersion: '0.2.0',
          fetchFn: missingFetch,
          extractFn: async () => {},
          installFn,
        }),
      /missing sha-256 checksum/i,
    );
    assert.equal(installed, false);
  });

  it('handles cache hits vs force checks, quiet background errors, and manual errors', async () => {
    const tmpRoot = makeTmpDir();
    try {
      const configDir = path.join(tmpRoot, 'config');
      let fetchCount = 0;
      let shouldFail = false;

      const fetchFn = async () => {
        fetchCount += 1;
        if (shouldFail) {
          throw new Error('Network unreachable');
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            tag_name: 'v0.3.0',
            html_url: 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.3.0',
            body: 'New release',
            published_at: '2026-12-01T00:00:00Z',
          }),
        };
      };

      // 1. Background failure stays quiet with status 'idle'
      shouldFail = true;
      const mgr = createUpdateManager({
        configDir,
        currentVersion: '0.2.0',
        fetchFn,
      });

      const bgErrState = await mgr.checkForUpdate({ force: false });
      assert.equal(bgErrState.status, 'idle');
      assert.equal(bgErrState.error, '');
      assert.equal(fetchCount, 1);

      // 2. Manual force failure sets status 'error'
      const forceErrState = await mgr.checkForUpdate({ force: true });
      assert.equal(forceErrState.status, 'error');
      assert.match(forceErrState.error, /network unreachable/i);
      assert.equal(fetchCount, 2);

      // 3. Force success populates state & cache; subsequent non-force check hits cache
      shouldFail = false;
      const okState = await mgr.checkForUpdate({ force: true });
      assert.equal(okState.status, 'available');
      assert.equal(okState.hasUpdate, true);
      assert.equal(okState.latestVersion, '0.3.0');
      assert.equal(fetchCount, 3);

      const cachedState = await mgr.checkForUpdate({ force: false });
      assert.equal(cachedState.latestVersion, '0.3.0');
      assert.equal(fetchCount, 3);

      const forcedRefresh = await mgr.checkForUpdate({ force: true });
      assert.equal(forcedRefresh.latestVersion, '0.3.0');
      assert.equal(fetchCount, 4);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('transitions updating -> restarting on performUpdate and calls onRestart', async () => {
    const tmpRoot = makeTmpDir();
    try {
      const configDir = path.join(tmpRoot, 'config');
      const archiveName = expectedArchiveName();
      const archiveBytes = Buffer.from('update-package-zip');
      const validHash = sha256Hex(archiveBytes);

      const fetchFn = async (url) => {
        if (url.startsWith('https://api.github.com/')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              tag_name: 'v0.3.0',
              html_url: 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.3.0',
              body: 'Release notes',
            }),
          };
        }
        if (url.endsWith(`/${archiveName}`)) {
          return { ok: true, status: 200, arrayBuffer: async () => archiveBytes };
        }
        if (url.endsWith('/SHA256SUMS.txt')) {
          return {
            ok: true,
            status: 200,
            arrayBuffer: async () => Buffer.from(`${validHash}  ${archiveName}\n`, 'utf8'),
          };
        }
        throw new Error(`Unexpected URL: ${url}`);
      };

      const extractFn = async ({ extractDir }) => {
        fs.writeFileSync(
          path.join(extractDir, 'package.json'),
          JSON.stringify({ name: 'agy-guise', version: '0.3.0' }),
          'utf8',
        );
      };

      const installFn = async () => ({
        ok: true,
        targetDir: path.join(tmpRoot, 'plugins', 'agy-guise'),
      });

      const statuses = [];
      let restartedWith = null;
      const mgr = createUpdateManager({
        configDir,
        currentVersion: '0.2.0',
        fetchFn,
        extractFn,
        installFn,
        onStateChange: (s) => statuses.push(s.status),
        onRestart: (res) => {
          restartedWith = res;
        },
      });

      const subscribedStatuses = [];
      const unsubscribe = mgr.subscribe((s) => subscribedStatuses.push(s.status));

      const outcome = await mgr.performUpdate();
      unsubscribe();

      assert.equal(outcome.ok, true);
      assert.equal(outcome.state.status, 'restarting');
      assert.equal(outcome.state.installedVersion, '0.3.0');
      assert.equal(outcome.state.hasUpdate, false);
      assert.deepEqual(statuses, ['updating', 'restarting']);
      assert.deepEqual(subscribedStatuses, ['updating', 'restarting']);
      assert.equal(restartedWith?.version, '0.3.0');
      assert.equal(restartedWith?.tag, 'v0.3.0');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('clears stale update cache when currentVersion >= cached latestVersion', () => {
    const tmpRoot = makeTmpDir();
    try {
      const configDir = path.join(tmpRoot, 'config');
      fs.mkdirSync(configDir, { recursive: true });
      const cachePath = path.join(configDir, 'update-cache.json');

      fs.writeFileSync(
        cachePath,
        JSON.stringify({
          currentVersion: '0.2.0',
          latestVersion: '0.3.0',
          tag: 'v0.3.0',
          hasUpdate: true,
          releaseUrl: 'https://github.com/demgkp1/antigravity-guise/releases/tag/v0.3.0',
          releaseNotes: 'Old cached update',
          checkedAt: Date.now(),
        }),
        'utf8',
      );

      const mgrEqual = createUpdateManager({
        configDir,
        currentVersion: '0.3.0',
      });
      const stateEqual = mgrEqual.getState();
      assert.equal(stateEqual.hasUpdate, false);
      assert.equal(stateEqual.status, 'idle');
      assert.equal(fs.existsSync(cachePath), false);

      // Also verify greater currentVersion clears stale cache even if hasUpdate was omitted
      fs.writeFileSync(
        cachePath,
        JSON.stringify({
          latestVersion: '0.3.0',
          tag: 'v0.3.0',
          checkedAt: Date.now(),
        }),
        'utf8',
      );
      const mgrNewer = createUpdateManager({
        configDir,
        currentVersion: '0.4.0',
      });
      assert.equal(mgrNewer.getState().hasUpdate, false);
      assert.equal(mgrNewer.getState().status, 'idle');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
