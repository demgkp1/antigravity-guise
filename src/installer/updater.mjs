import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getDefaultConfigDir, stripBom } from '../config/store.mjs';
import { installPlugin } from './plugin-manager.mjs';

const execFileAsync = promisify(execFile);

export const DEFAULT_REPO = 'demgkp1/antigravity-guise';
export const DEFAULT_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 60000;
const DEFAULT_STARTUP_DELAY_MS = 4000;
const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const MAX_RELEASE_NOTES_LENGTH = 320;

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const RELEASE_TAG_RE = /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const REDIRECT_TAG_RE = /\/releases\/tag\/(v?\d+\.\d+\.\d+[^/?#]*)/;

function readPackageVersion() {
  try {
    const pkgPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../package.json');
    const parsed = JSON.parse(stripBom(fs.readFileSync(pkgPath, 'utf8')));
    return typeof parsed?.version === 'string' && parsed.version.trim() ? parsed.version.trim() : '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function assertValidRepo(repo) {
  if (typeof repo !== 'string' || !REPO_RE.test(repo.trim())) {
    throw new Error(`Invalid GitHub repository: ${String(repo)}`);
  }
  return repo.trim();
}

function parseSemver(input) {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const match = SEMVER_RE.exec(trimmed);
  if (!match) return null;

  const prerelease = match[4]
    ? match[4].split('.').filter((part) => part.length > 0)
    : [];

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease,
    raw: trimmed.replace(/^v/i, ''),
  };
}

function compareIdentifiers(a, b) {
  const aIsNum = /^\d+$/.test(a);
  const bIsNum = /^\d+$/.test(b);

  if (aIsNum && bIsNum) {
    const na = BigInt(a);
    const nb = BigInt(b);
    return na < nb ? -1 : na > nb ? 1 : 0;
  }
  if (aIsNum && !bIsNum) return -1;
  if (!aIsNum && bIsNum) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);

  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;

  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;

  const aHasPre = pa.prerelease.length > 0;
  const bHasPre = pb.prerelease.length > 0;
  if (!aHasPre && !bHasPre) return 0;
  if (!aHasPre && bHasPre) return 1;
  if (aHasPre && !bHasPre) return -1;

  const len = Math.min(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i += 1) {
    const cmp = compareIdentifiers(pa.prerelease[i], pb.prerelease[i]);
    if (cmp !== 0) return cmp;
  }

  if (pa.prerelease.length === pb.prerelease.length) return 0;
  return pa.prerelease.length < pb.prerelease.length ? -1 : 1;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseSha256Sums(text, filename) {
  if (typeof text !== 'string' || typeof filename !== 'string' || !filename.trim()) {
    return null;
  }
  const normalized = text.replace(/\r\n/g, '\n');
  const escapedName = escapeRegExp(filename.trim());
  const re = new RegExp(`^\\s*([0-9a-fA-F]{64})\\s+\\*?(?:\\.\\/)?${escapedName}\\s*$`, 'm');
  const match = re.exec(normalized);
  return match ? match[1].toLowerCase() : null;
}

function formatReleaseNotes(body) {
  if (typeof body !== 'string') return '';
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= MAX_RELEASE_NOTES_LENGTH) {
    return plain;
  }
  return `${plain.slice(0, MAX_RELEASE_NOTES_LENGTH - 3).trimEnd()}...`;
}

function validateReleaseTag(rawTag) {
  const tag = typeof rawTag === 'string' ? rawTag.trim() : '';
  if (!tag || !RELEASE_TAG_RE.test(tag)) {
    throw new Error(`Invalid release tag: ${String(rawTag)}`);
  }
  return tag;
}

async function fetchWithTimeout(fetchFn, url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  if (typeof fetchFn !== 'function') {
    throw new Error('fetch is not available');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs);
  if (typeof timer.unref === 'function') timer.unref();
  try {
    return await fetchFn(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkLatestRelease({
  repo = DEFAULT_REPO,
  currentVersion = readPackageVersion(),
  fetchFn = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  const safeRepo = assertValidRepo(repo);
  const safeCurrent = typeof currentVersion === 'string' && currentVersion.trim()
    ? currentVersion.trim().replace(/^v/i, '')
    : readPackageVersion();
  const userAgent = `agy-guise/${safeCurrent}`;

  const apiUrl = `https://api.github.com/repos/${safeRepo}/releases/latest`;
  const apiRes = await fetchWithTimeout(
    fetchFn,
    apiUrl,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': userAgent,
      },
    },
    timeoutMs,
  );

  let tag = '';
  let releaseUrl = '';
  let releaseNotes = '';
  let publishedAt = '';

  if (apiRes.ok) {
    const data = await apiRes.json();
    tag = validateReleaseTag(data?.tag_name);
    releaseUrl = typeof data?.html_url === 'string' && data.html_url
      ? data.html_url
      : `https://github.com/${safeRepo}/releases/tag/${encodeURIComponent(tag)}`;
    releaseNotes = formatReleaseNotes(data?.body || '');
    publishedAt = typeof data?.published_at === 'string' ? data.published_at : '';
  } else {
    const fallbackUrl = `https://github.com/${safeRepo}/releases/latest`;
    const htmlRes = await fetchWithTimeout(
      fetchFn,
      fallbackUrl,
      {
        redirect: 'manual',
        headers: {
          'User-Agent': userAgent,
        },
      },
      timeoutMs,
    );

    const locationHeader = typeof htmlRes.headers?.get === 'function'
      ? htmlRes.headers.get('location')
      : '';
    const candidateUrl = locationHeader
      ? new URL(locationHeader, fallbackUrl).href
      : (typeof htmlRes.url === 'string' ? htmlRes.url : '');

    const tagMatch = REDIRECT_TAG_RE.exec(candidateUrl);
    if (!tagMatch) {
      throw new Error(
        `Failed to check latest release (API HTTP ${apiRes.status}, fallback HTTP ${htmlRes.status})`,
      );
    }

    let decodedTag = tagMatch[1];
    try {
      decodedTag = decodeURIComponent(decodedTag);
    } catch {}

    tag = validateReleaseTag(decodedTag);
    releaseUrl = `https://github.com/${safeRepo}/releases/tag/${encodeURIComponent(tag)}`;
  }

  const latestVersion = tag.replace(/^v/i, '');
  const hasUpdate = compareSemver(latestVersion, safeCurrent) > 0;

  return {
    currentVersion: safeCurrent,
    latestVersion,
    tag,
    hasUpdate,
    releaseUrl,
    releaseNotes,
    publishedAt,
    checkedAt: Date.now(),
  };
}

async function fetchBufferWithLimit(fetchFn, url, userAgent, maxBytes, timeoutMs) {
  const res = await fetchWithTimeout(
    fetchFn,
    url,
    {
      headers: {
        'User-Agent': userAgent,
      },
    },
    timeoutMs,
  );
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }

  const lenHeader = typeof res.headers?.get === 'function' ? res.headers.get('content-length') : null;
  if (lenHeader !== null && lenHeader !== '') {
    const declaredSize = Number(lenHeader);
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      throw new Error(`Download exceeds maximum size of ${maxBytes} bytes`);
    }
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > maxBytes) {
    throw new Error(`Download exceeds maximum size of ${maxBytes} bytes`);
  }
  return buf;
}

async function fetchText(fetchFn, url, userAgent, timeoutMs) {
  const res = await fetchWithTimeout(
    fetchFn,
    url,
    {
      headers: {
        'User-Agent': userAgent,
      },
    },
    timeoutMs,
  );
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }
  if (typeof res.text === 'function') {
    return await res.text();
  }
  return Buffer.from(await res.arrayBuffer()).toString('utf8');
}

async function defaultExtractArchive({ archivePath, extractDir }) {
  if (process.platform === 'win32') {
    const escapedArchive = archivePath.replace(/'/g, "''");
    const escapedDest = extractDir.replace(/'/g, "''");
    await execFileAsync('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Expand-Archive -LiteralPath '${escapedArchive}' -DestinationPath '${escapedDest}' -Force`,
    ]);
    return;
  }

  await execFileAsync('tar', ['-xzf', archivePath, '-C', extractDir]);
}

function locateExtractedPackageRoot(extractDir) {
  const nestedDir = path.join(extractDir, 'agy-guise');
  const pkgDir = fs.existsSync(path.join(nestedDir, 'bin', 'agy-guise.mjs'))
    ? nestedDir
    : extractDir;

  const pkgJsonPath = path.join(pkgDir, 'package.json');
  if (!fs.existsSync(pkgJsonPath)) {
    throw new Error(`Extracted release is missing package.json in ${pkgDir}`);
  }

  const stat = fs.lstatSync(pkgJsonPath);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error(`Invalid extracted package.json: ${pkgJsonPath}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(stripBom(fs.readFileSync(pkgJsonPath, 'utf8')));
  } catch (err) {
    throw new Error(`Invalid package.json in extracted release: ${err.message}`);
  }

  const extractedVersion = typeof parsed?.version === 'string' ? parsed.version.trim() : '';
  if (!parseSemver(extractedVersion)) {
    throw new Error(`Extracted package.json has invalid version: ${String(parsed?.version)}`);
  }

  return { pkgDir, extractedVersion: extractedVersion.replace(/^v/i, '') };
}

export async function applyReleaseUpdate({
  repo = DEFAULT_REPO,
  targetVersion,
  tag,
  currentVersion = readPackageVersion(),
  geminiDir,
  dataDir,
  fetchFn = globalThis.fetch,
  extractFn = defaultExtractArchive,
  installFn = installPlugin,
  logger,
} = {}) {
  const safeRepo = assertValidRepo(repo);
  const safeCurrent = typeof currentVersion === 'string' && currentVersion.trim()
    ? currentVersion.trim().replace(/^v/i, '')
    : readPackageVersion();
  const userAgent = `agy-guise/${safeCurrent}`;

  let resolvedTag = tag;
  let resolvedVersion = targetVersion;

  if (!resolvedTag && !resolvedVersion) {
    const latest = await checkLatestRelease({
      repo: safeRepo,
      currentVersion: safeCurrent,
      fetchFn,
    });
    resolvedTag = latest.tag;
    resolvedVersion = latest.latestVersion;
  }

  const rawRef = String(resolvedTag || resolvedVersion || '').trim();
  const parsed = parseSemver(rawRef);
  if (!parsed) {
    throw new Error(`Invalid target release version: ${rawRef}`);
  }

  const version = parsed.raw;
  const normalizedTag = `v${version}`;
  const archiveName = process.platform === 'win32' ? 'agy-guise.zip' : 'agy-guise.tar.gz';

  const baseDownloadUrl = `https://github.com/${safeRepo}/releases/download/${encodeURIComponent(normalizedTag)}`;
  const archiveUrl = `${baseDownloadUrl}/${archiveName}`;
  const sumsUrl = `${baseDownloadUrl}/SHA256SUMS.txt`;

  logger?.info?.(`Downloading ${archiveName} for ${normalizedTag}...`);
  const [archiveBytes, sumsText] = await Promise.all([
    fetchBufferWithLimit(fetchFn, archiveUrl, userAgent, MAX_ARCHIVE_BYTES, DEFAULT_DOWNLOAD_TIMEOUT_MS),
    fetchText(fetchFn, sumsUrl, userAgent, DEFAULT_TIMEOUT_MS),
  ]);

  const expectedHash = parseSha256Sums(sumsText, archiveName);
  if (!expectedHash) {
    throw new Error(`Missing SHA-256 checksum for ${archiveName} in SHA256SUMS.txt`);
  }

  const actualHash = crypto.createHash('sha256').update(archiveBytes).digest('hex');
  if (actualHash !== expectedHash) {
    throw new Error(
      `SHA-256 checksum mismatch for ${archiveName}: expected ${expectedHash}, got ${actualHash}`,
    );
  }

  const tempRoot = path.join(os.tmpdir(), `agy-guise-update-${crypto.randomUUID()}`);
  const extractDir = path.join(tempRoot, 'extract');
  const archivePath = path.join(tempRoot, archiveName);

  try {
    fs.mkdirSync(extractDir, { recursive: true });
    fs.writeFileSync(archivePath, archiveBytes);

    await extractFn({ archivePath, extractDir, archiveName, tag: normalizedTag, version });

    const { pkgDir } = locateExtractedPackageRoot(extractDir);
    const installResult = await installFn({
      sourceDir: pkgDir,
      geminiDir,
      dataDir,
    });

    return {
      ok: true,
      previousVersion: safeCurrent,
      version,
      tag: normalizedTag,
      targetDir: installResult?.targetDir || '',
    };
  } finally {
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    } catch {}
  }
}

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`,
  );
  fs.writeFileSync(tmpPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
}

function createInitialState(currentVersion) {
  return {
    currentVersion,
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
}

export function createUpdateManager({
  configDir = getDefaultConfigDir(),
  currentVersion = readPackageVersion(),
  repo = DEFAULT_REPO,
  checkIntervalMs = DEFAULT_CHECK_INTERVAL_MS,
  startupDelayMs = DEFAULT_STARTUP_DELAY_MS,
  fetchFn = globalThis.fetch,
  extractFn = defaultExtractArchive,
  installFn = installPlugin,
  geminiDir,
  dataDir,
  logger,
  onStateChange,
  onRestart,
} = {}) {
  const safeRepo = assertValidRepo(repo);
  const safeCurrent = typeof currentVersion === 'string' && currentVersion.trim()
    ? currentVersion.trim().replace(/^v/i, '')
    : readPackageVersion();
  const safeConfigDir = path.resolve(configDir || getDefaultConfigDir());
  const cachePath = path.join(safeConfigDir, 'update-cache.json');

  let state = createInitialState(safeCurrent);
  const subscribers = new Set();
  let pendingCheck = null;
  let pendingUpdate = null;
  let startupTimer = null;
  let intervalTimer = null;

  function loadCache() {
    try {
      if (!fs.existsSync(cachePath)) return;
      const raw = stripBom(fs.readFileSync(cachePath, 'utf8'));
      if (!raw.trim()) return;
      const cache = JSON.parse(raw);
      if (!cache || typeof cache !== 'object' || Array.isArray(cache)) return;

      const checkedAt = Number(cache.checkedAt);
      const latestVersion = typeof cache.latestVersion === 'string'
        ? cache.latestVersion.trim().replace(/^v/i, '')
        : '';

      if (!Number.isFinite(checkedAt) || checkedAt <= 0 || !parseSemver(latestVersion)) {
        return;
      }

      const cmp = compareSemver(latestVersion, safeCurrent);
      if (cmp > 0) {
        state = {
          ...state,
          status: 'available',
          latestVersion,
          tag: typeof cache.tag === 'string' && cache.tag.trim()
            ? cache.tag.trim()
            : `v${latestVersion}`,
          hasUpdate: true,
          releaseUrl: typeof cache.releaseUrl === 'string' ? cache.releaseUrl : '',
          releaseNotes: typeof cache.releaseNotes === 'string' ? cache.releaseNotes : '',
          checkedAt,
        };
      } else if (cmp === 0 && cache.hasUpdate !== true) {
        state = {
          ...state,
          status: 'up-to-date',
          latestVersion,
          tag: typeof cache.tag === 'string' && cache.tag.trim()
            ? cache.tag.trim()
            : `v${latestVersion}`,
          hasUpdate: false,
          releaseUrl: typeof cache.releaseUrl === 'string' ? cache.releaseUrl : '',
          releaseNotes: typeof cache.releaseNotes === 'string' ? cache.releaseNotes : '',
          checkedAt,
        };
      } else {
        // Stale cache (e.g. user already upgraded past or to cached update)
        try {
          fs.unlinkSync(cachePath);
        } catch {}
      }
    } catch {
      // Ignore corrupted cache gracefully
    }
  }

  function saveCache(next) {
    try {
      atomicWriteJson(cachePath, {
        latestVersion: next.latestVersion,
        tag: next.tag,
        hasUpdate: next.hasUpdate,
        releaseUrl: next.releaseUrl,
        releaseNotes: next.releaseNotes,
        checkedAt: next.checkedAt,
      });
    } catch (err) {
      logger?.warn?.('Failed to persist update cache', err);
    }
  }

  function getState() {
    return { ...state };
  }

  function notify() {
    const snapshot = getState();
    if (typeof onStateChange === 'function') {
      try {
        onStateChange(snapshot);
      } catch {}
    }
    for (const fn of subscribers) {
      try {
        fn(snapshot);
      } catch {}
    }
  }

  function setState(patch) {
    state = { ...state, ...patch };
    notify();
    return getState();
  }

  loadCache();

  async function checkForUpdate({ force = false } = {}) {
    if (state.status === 'updating' || state.status === 'restarting') {
      return getState();
    }
    if (pendingCheck) {
      return pendingCheck;
    }

    if (!force && state.checkedAt > 0 && (Date.now() - state.checkedAt) < checkIntervalMs && state.status !== 'error') {
      return getState();
    }

    const prevState = getState();
    pendingCheck = (async () => {
      setState({ status: 'checking', error: '' });
      try {
        const latest = await checkLatestRelease({
          repo: safeRepo,
          currentVersion: safeCurrent,
          fetchFn,
        });

        const nextPatch = {
          latestVersion: latest.latestVersion,
          tag: latest.tag,
          hasUpdate: latest.hasUpdate,
          releaseUrl: latest.releaseUrl,
          releaseNotes: latest.releaseNotes,
          checkedAt: latest.checkedAt,
          status: latest.hasUpdate ? 'available' : 'up-to-date',
          error: '',
        };
        const nextState = setState(nextPatch);
        saveCache(nextState);
        return nextState;
      } catch (err) {
        const message = err?.message || String(err);
        if (!force) {
          const quietStatus = prevState.status === 'checking' || prevState.status === 'error'
            ? 'idle'
            : prevState.status;
          return setState({
            ...prevState,
            status: quietStatus,
            error: '',
          });
        }
        return setState({
          status: 'error',
          error: message,
        });
      } finally {
        pendingCheck = null;
      }
    })();

    return pendingCheck;
  }

  async function performUpdate() {
    if (pendingUpdate) {
      return pendingUpdate;
    }

    pendingUpdate = (async () => {
      setState({ status: 'updating', error: '' });
      try {
        const result = await applyReleaseUpdate({
          repo: safeRepo,
          tag: state.tag || undefined,
          targetVersion: state.latestVersion || undefined,
          currentVersion: safeCurrent,
          geminiDir,
          dataDir: dataDir || safeConfigDir,
          fetchFn,
          extractFn,
          installFn,
          logger,
        });

        const nextState = setState({
          status: 'restarting',
          installedVersion: result.version,
          latestVersion: result.version,
          tag: result.tag,
          hasUpdate: false,
          checkedAt: Date.now(),
          error: '',
        });
        saveCache(nextState);

        if (typeof onRestart === 'function') {
          try {
            await onRestart(result);
          } catch (err) {
            logger?.warn?.('onRestart callback failed', err);
          }
        }

        return {
          ok: true,
          state: nextState,
          result,
        };
      } catch (err) {
        const message = err?.message || String(err);
        const errorState = setState({
          status: 'error',
          error: message,
        });
        return {
          ok: false,
          error: message,
          state: errorState,
        };
      } finally {
        pendingUpdate = null;
      }
    })();

    return pendingUpdate;
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') {
      return () => {};
    }
    subscribers.add(fn);
    return () => {
      subscribers.delete(fn);
    };
  }

  function startBackgroundCheck() {
    stop();
    startupTimer = setTimeout(() => {
      startupTimer = null;
      void checkForUpdate({ force: false });
    }, startupDelayMs);
    if (typeof startupTimer.unref === 'function') startupTimer.unref();

    intervalTimer = setInterval(() => {
      void checkForUpdate({ force: false });
    }, checkIntervalMs);
    if (typeof intervalTimer.unref === 'function') intervalTimer.unref();
  }

  function stop() {
    if (startupTimer) {
      clearTimeout(startupTimer);
      startupTimer = null;
    }
    if (intervalTimer) {
      clearInterval(intervalTimer);
      intervalTimer = null;
    }
  }

  return {
    getState,
    checkForUpdate,
    performUpdate,
    subscribe,
    startBackgroundCheck,
    stop,
  };
}
