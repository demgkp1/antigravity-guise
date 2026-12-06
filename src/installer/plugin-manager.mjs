import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_NAME, stripBom } from '../config/store.mjs';
import { removeAll } from '../daemon/index.mjs';

const DEFAULT_SOURCE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const PROTECTED_DIR_NAMES = Object.freeze([
  'conversations_archive',
  'Antigravity-Spark',
  'prism-knowledge-space',
]);

const PROTECTED_DIR_SET = new Set(PROTECTED_DIR_NAMES.map((n) => n.toLowerCase()));
const FORBIDDEN_BASENAMES = new Set(['.gemini', 'config', 'antigravity', 'plugins']);

const RUNTIME_ENTRIES = ['package.json', 'plugin.json', 'assets', 'sidecars', 'src', 'bin'];
const OPTIONAL_RUNTIME_ENTRIES = ['LICENSE', 'README.md'];
const EXCLUDED_COPY_NAMES = new Set(['.git', 'test', 'node_modules']);

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function assertNoSymlinkPath(targetPath) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) {
    throw new Error('Path must be a non-empty string');
  }

  const resolved = path.resolve(targetPath);
  const parsed = path.parse(resolved);
  const relative = resolved.slice(parsed.root.length);
  const segments = relative.split(path.sep).filter(Boolean);

  let current = parsed.root;
  try {
    const rootStat = fs.lstatSync(current);
    if (rootStat.isSymbolicLink()) {
      throw new Error(`Refusing symbolic link path: ${current}`);
    }
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }

  for (const segment of segments) {
    current = path.join(current, segment);
    try {
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) {
        throw new Error(`Refusing symbolic link path component: ${current}`);
      }
    } catch (err) {
      if (err?.code === 'ENOENT') {
        break;
      }
      throw err;
    }
  }

  return resolved;
}

export function assertSafeTargetDir(targetDir, allowedParent) {
  if (typeof allowedParent !== 'string' || !allowedParent.trim()) {
    throw new Error('allowedParent must be a non-empty string');
  }

  const resolvedParent = assertNoSymlinkPath(allowedParent);
  const resolvedTarget = assertNoSymlinkPath(targetDir);

  const root = path.parse(resolvedTarget).root;
  if (resolvedTarget === root) {
    throw new Error(`Refusing filesystem root directory: ${resolvedTarget}`);
  }

  const segments = resolvedTarget.split(path.sep).filter(Boolean);
  for (const seg of segments) {
    if (PROTECTED_DIR_SET.has(seg.toLowerCase())) {
      throw new Error(`Refusing protected directory segment "${seg}" in ${resolvedTarget}`);
    }
  }

  const baseName = path.basename(resolvedTarget).toLowerCase();
  if (FORBIDDEN_BASENAMES.has(baseName)) {
    throw new Error(`Refusing protected root directory: ${resolvedTarget}`);
  }

  const normalizedForEnds = resolvedTarget.replace(/\\/g, '/').toLowerCase();
  if (
    normalizedForEnds.endsWith('/.gemini') ||
    normalizedForEnds.endsWith('/.gemini/config') ||
    normalizedForEnds.endsWith('/.gemini/antigravity')
  ) {
    throw new Error(`Refusing protected .gemini directory: ${resolvedTarget}`);
  }

  const rel = path.relative(resolvedParent, resolvedTarget);
  if (!rel || rel === '.' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(
      `Target directory ${resolvedTarget} must be a strict descendant of ${resolvedParent}`,
    );
  }

  return resolvedTarget;
}

function atomicWriteJson(filePath, data) {
  assertNoSymlinkPath(filePath);
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}.tmp`,
  );
  const content = `${JSON.stringify(data, null, 2)}\n`;
  if (process.platform !== 'win32') {
    fs.writeFileSync(tmpPath, content, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(tmpPath, 0o600);
    } catch {}
  } else {
    fs.writeFileSync(tmpPath, content, 'utf8');
  }
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
}

function readConfigJsonSafe(filePath) {
  assertNoSymlinkPath(filePath);
  if (!fs.existsSync(filePath)) return {};
  const raw = stripBom(fs.readFileSync(filePath, 'utf8'));
  if (!raw.trim()) return {};
  const parsed = JSON.parse(raw);
  if (!isPlainObject(parsed)) {
    throw new Error(`Expected JSON object in ${filePath}`);
  }
  return parsed;
}

function copyEntryNoSymlink(srcPath, destPath) {
  const stat = fs.lstatSync(srcPath);
  if (stat.isSymbolicLink()) {
    throw new Error(`Refusing to copy symbolic link: ${srcPath}`);
  }

  if (stat.isDirectory()) {
    fs.mkdirSync(destPath, { recursive: true });
    const entries = fs.readdirSync(srcPath, { withFileTypes: true });
    for (const entry of entries) {
      if (EXCLUDED_COPY_NAMES.has(entry.name)) continue;
      if (entry.isSymbolicLink()) continue;
      copyEntryNoSymlink(path.join(srcPath, entry.name), path.join(destPath, entry.name));
    }
    return;
  }

  if (stat.isFile()) {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
  }
}

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function isOwnedDaemonScript(scriptValue, targetDir, sourceDir) {
  if (typeof scriptValue !== 'string' || !scriptValue.trim()) return false;
  const normalized = scriptValue.replace(/\\/g, '/').toLowerCase();
  const normTarget = targetDir.replace(/\\/g, '/').toLowerCase();
  const normSource = sourceDir.replace(/\\/g, '/').toLowerCase();

  if (normalized.startsWith(normTarget) || normalized.startsWith(normSource)) {
    return true;
  }
  return (
    normalized.includes('/agy-guise/') ||
    normalized.endsWith('/bin/agy-guise.mjs') ||
    normalized.endsWith('/sidecars/daemon/main.mjs')
  );
}

async function stopDaemonIfRunning(dataDir, targetDir, sourceDir) {
  const pidFile = path.join(dataDir, '.daemon.pid');
  if (!fs.existsSync(pidFile)) return false;

  let info;
  try {
    info = JSON.parse(stripBom(fs.readFileSync(pidFile, 'utf8')));
  } catch {
    return false;
  }

  const pid = Number(info?.pid);
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) {
    return false;
  }
  if (!isOwnedDaemonScript(info?.script, targetDir, sourceDir)) {
    return false;
  }
  if (!isProcessAlive(pid)) {
    try {
      fs.unlinkSync(pidFile);
    } catch {}
    return false;
  }

  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    return false;
  }

  for (let i = 0; i < 6; i += 1) {
    await sleep(60);
    if (!isProcessAlive(pid)) break;
  }

  if (!isProcessAlive(pid)) {
    try {
      if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);
    } catch {}
  }

  return true;
}

function resolvePaths(options = {}) {
  const geminiDir = options.geminiDir
    ? path.resolve(options.geminiDir)
    : path.join(os.homedir(), '.gemini');
  const sourceDir = options.sourceDir ? path.resolve(options.sourceDir) : DEFAULT_SOURCE_DIR;
  const pluginsRoot = path.join(geminiDir, 'config', 'plugins');
  const targetDir = path.join(pluginsRoot, APP_NAME);
  const configFile = path.join(geminiDir, 'config', 'config.json');
  const dataRoot = path.join(geminiDir, 'antigravity', 'sidecar_data');
  const dataDir = options.dataDir ? path.resolve(options.dataDir) : path.join(dataRoot, APP_NAME);

  return {
    geminiDir,
    sourceDir,
    pluginsRoot,
    targetDir,
    configFile,
    dataRoot,
    dataDir,
  };
}

export async function installPlugin(options = {}) {
  const { geminiDir, sourceDir, pluginsRoot, targetDir, configFile, dataDir } =
    resolvePaths(options);

  assertNoSymlinkPath(geminiDir);
  assertNoSymlinkPath(sourceDir);
  assertSafeTargetDir(targetDir, pluginsRoot);
  assertNoSymlinkPath(configFile);

  fs.mkdirSync(pluginsRoot, { recursive: true });
  assertNoSymlinkPath(pluginsRoot);

  // Stop previous daemon (if running) and clean existing target directory before copying runtime files
  if (fs.existsSync(targetDir)) {
    assertSafeTargetDir(targetDir, pluginsRoot);
    await stopDaemonIfRunning(dataDir, targetDir, sourceDir);
    fs.rmSync(targetDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }
  fs.mkdirSync(targetDir, { recursive: true });

  for (const entry of RUNTIME_ENTRIES) {
    const srcEntry = path.join(sourceDir, entry);
    if (!fs.existsSync(srcEntry)) {
      throw new Error(`Missing required plugin entry: ${srcEntry}`);
    }
    copyEntryNoSymlink(srcEntry, path.join(targetDir, entry));
  }

  for (const entry of OPTIONAL_RUNTIME_ENTRIES) {
    const srcEntry = path.join(sourceDir, entry);
    if (fs.existsSync(srcEntry)) {
      copyEntryNoSymlink(srcEntry, path.join(targetDir, entry));
    }
  }

  const currentConfig = readConfigJsonSafe(configFile);
  const nextPlugins = isPlainObject(currentConfig.plugins) ? { ...currentConfig.plugins } : {};
  const prevEntry = isPlainObject(nextPlugins[APP_NAME]) ? nextPlugins[APP_NAME] : {};
  nextPlugins[APP_NAME] = {
    ...prevEntry,
    enabled: true,
  };

  const nextConfig = {
    ...currentConfig,
    plugins: nextPlugins,
  };

  atomicWriteJson(configFile, nextConfig);

  return {
    ok: true,
    pluginName: APP_NAME,
    sourceDir,
    targetDir,
    configFile,
  };
}

export async function uninstallPlugin(options = {}) {
  const { geminiDir, sourceDir, pluginsRoot, targetDir, configFile, dataRoot, dataDir } =
    resolvePaths(options);

  assertNoSymlinkPath(geminiDir);
  assertSafeTargetDir(targetDir, pluginsRoot);
  assertNoSymlinkPath(configFile);

  const daemonStopped = await stopDaemonIfRunning(dataDir, targetDir, sourceDir);

  if (options.skipCdpTeardown !== true) {
    try {
      await removeAll({ configDir: dataDir });
    } catch (err) {
      if (options.logger && typeof options.logger.warn === 'function') {
        options.logger.warn('CDP teardown warning during uninstall', err);
      }
    }
  }

  if (fs.existsSync(configFile)) {
    const currentConfig = readConfigJsonSafe(configFile);
    const nextConfig = { ...currentConfig };

    if (isPlainObject(nextConfig.plugins)) {
      const nextPlugins = { ...nextConfig.plugins };
      delete nextPlugins[APP_NAME];
      nextConfig.plugins = nextPlugins;
    }

    if (isPlainObject(nextConfig.sidecars)) {
      const sidecarPrefix = `${APP_NAME}/`;
      const nextSidecars = { ...nextConfig.sidecars };
      for (const key of Object.keys(nextSidecars)) {
        if (key.startsWith(sidecarPrefix)) {
          delete nextSidecars[key];
        }
      }
      nextConfig.sidecars = nextSidecars;
    }

    atomicWriteJson(configFile, nextConfig);
  }

  if (fs.existsSync(targetDir)) {
    assertSafeTargetDir(targetDir, pluginsRoot);
    fs.rmSync(targetDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 80 });
  }

  let purgedData = false;
  if (options.purgeData === true && fs.existsSync(dataDir)) {
    assertSafeTargetDir(dataDir, dataRoot);
    fs.rmSync(dataDir, { recursive: true, force: true });
    purgedData = true;
  }

  return {
    ok: true,
    pluginName: APP_NAME,
    targetDir,
    configFile,
    daemonStopped,
    purgedData,
  };
}
