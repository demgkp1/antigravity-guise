import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_ENTRIES = [
  'package.json',
  'plugin.json',
  'mcp_config.json',
  'LICENSE',
  'README.md',
  'THIRD_PARTY_LICENSES.md',
  'assets',
  'bin',
  'sidecars',
  'skills',
  'src',
  'vendor',
];
const REQUIRED_AD_ASTRA_ASSETS = [
  'vendor/ad-astra/overlay.js',
  'vendor/ad-astra/overlay.css',
  'vendor/ad-astra/server.mjs',
  'vendor/ad-astra/studio-core.mjs',
  'vendor/ad-astra/studio.html',
  'vendor/ad-astra/panel-studio/studio.html',
];
const PANEL_STUDIO_ASSETS_DIR = 'vendor/ad-astra/panel-studio/assets';
const EXCLUDED_NAMES = new Set(['.git', 'test', 'node_modules', 'dist', 'packages', '.DS_Store', 'Thumbs.db']);

function normalizeUnixText(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

function checkAsciiSafe(content, label) {
  const lines = content.split(/\r?\n/);
  const nonAsciiLines = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (/[^\x00-\x7F]/.test(lines[i])) {
      nonAsciiLines.push(i + 1);
    }
  }
  if (nonAsciiLines.length > 0) {
    console.warn(
      `[pack-release] WARN: ${label} contains non-ASCII characters on line(s) ${nonAsciiLines.join(', ')}; PowerShell 5.1 "irm | iex" requires pure ASCII to avoid encoding corruption.`,
    );
  }
}

function copyEntryNoSymlink(srcPath, destPath) {
  const stat = fs.lstatSync(srcPath);
  if (stat.isSymbolicLink()) {
    throw new Error(`Refusing symbolic link in release staging: ${srcPath}`);
  }

  if (stat.isDirectory()) {
    fs.mkdirSync(destPath, { recursive: true });
    for (const entry of fs.readdirSync(srcPath, { withFileTypes: true })) {
      if (EXCLUDED_NAMES.has(entry.name)) continue;
      if (entry.isSymbolicLink()) continue;
      copyEntryNoSymlink(path.join(srcPath, entry.name), path.join(destPath, entry.name));
    }
    return;
  }

  if (stat.isFile()) {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const ext = path.extname(srcPath).toLowerCase();
    if (ext === '.mjs' || ext === '.sh') {
      const normalized = normalizeUnixText(fs.readFileSync(srcPath, 'utf8'));
      fs.writeFileSync(destPath, normalized, 'utf8');
      if (process.platform !== 'win32' && ext === '.sh') {
        fs.chmodSync(destPath, 0o755);
      }
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function createZipArchive(stageRoot, stagePkgDir, outZipPath) {
  if (fs.existsSync(outZipPath)) {
    fs.rmSync(outZipPath, { force: true });
  }

  if (process.platform === 'win32') {
    const escapedSrc = stagePkgDir.replace(/'/g, "''");
    const escapedDest = outZipPath.replace(/'/g, "''");
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Compress-Archive -LiteralPath '${escapedSrc}' -DestinationPath '${escapedDest}' -Force`,
      ],
      { stdio: 'inherit' },
    );
    return;
  }

  try {
    execFileSync('zip', ['-r', '-q', outZipPath, 'agy-guise'], {
      cwd: stageRoot,
      stdio: 'inherit',
    });
    return;
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }

  const pyScript = [
    'import os, sys, zipfile',
    'src_root, out_zip = sys.argv[1], sys.argv[2]',
    'with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED) as zf:',
    '  for root, _, files in os.walk(src_root):',
    '    for f in sorted(files):',
    '      full = os.path.join(root, f)',
    '      rel = os.path.relpath(full, os.path.dirname(src_root))',
    '      zf.write(full, rel)',
  ].join('\n');

  execFileSync('python3', ['-c', pyScript, stagePkgDir, outZipPath], { stdio: 'inherit' });
}

function createTarGzArchive(stageRoot, outTarPath) {
  if (fs.existsSync(outTarPath)) {
    fs.rmSync(outTarPath, { force: true });
  }
  execFileSync('tar', ['-czf', outTarPath, '-C', stageRoot, 'agy-guise'], {
    stdio: 'inherit',
  });
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KiB (${bytes} B)`;
}

function validateAdAstraBundle() {
  const invalid = [];
  for (const relPath of REQUIRED_AD_ASTRA_ASSETS) {
    const absPath = path.join(REPO_ROOT, relPath);
    if (!fs.existsSync(absPath)) {
      invalid.push(`${relPath} (missing)`);
      continue;
    }
    const stat = fs.lstatSync(absPath);
    if (stat.isSymbolicLink() || !stat.isFile() || stat.size === 0) {
      invalid.push(`${relPath} (${stat.size === 0 ? 'empty' : 'not a regular file'})`);
    }
  }

  const panelAssetsAbsPath = path.join(REPO_ROOT, PANEL_STUDIO_ASSETS_DIR);
  if (!fs.existsSync(panelAssetsAbsPath)) {
    invalid.push(`${PANEL_STUDIO_ASSETS_DIR} (missing)`);
  } else {
    const dirStat = fs.lstatSync(panelAssetsAbsPath);
    if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
      invalid.push(`${PANEL_STUDIO_ASSETS_DIR} (not a directory)`);
    } else {
      const entries = fs.readdirSync(panelAssetsAbsPath, { withFileTypes: true });
      let hasJs = false;
      let hasCss = false;
      for (const entry of entries) {
        if (entry.isSymbolicLink() || !entry.isFile()) continue;
        const entryStat = fs.lstatSync(path.join(panelAssetsAbsPath, entry.name));
        if (entryStat.size === 0) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (ext === '.js') hasJs = true;
        if (ext === '.css') hasCss = true;
      }
      if (!hasJs) {
        invalid.push(`${PANEL_STUDIO_ASSETS_DIR} (missing non-empty .js asset)`);
      }
      if (!hasCss) {
        invalid.push(`${PANEL_STUDIO_ASSETS_DIR} (missing non-empty .css asset)`);
      }
    }
  }

  if (invalid.length > 0) {
    throw new Error(
      `Missing or empty Ad Astra vendor bundle asset(s): ${invalid.join(', ')}. Please run "npm run build:ad-astra" before running pack-release.`,
    );
  }
}

function main() {
  const pkgJsonPath = path.join(REPO_ROOT, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
  const version = String(pkg.version || '').trim();
  if (!version) {
    throw new Error('Missing version in package.json');
  }

  validateAdAstraBundle();

  const tag = `v${version}`;
  const distDir = path.join(REPO_ROOT, 'dist');
  const stageRoot = path.join(distDir, '.stage');
  const stagePkgDir = path.join(stageRoot, 'agy-guise');

  fs.mkdirSync(distDir, { recursive: true });
  if (fs.existsSync(stageRoot)) {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
  fs.mkdirSync(stagePkgDir, { recursive: true });

  try {
    for (const entry of PACKAGE_ENTRIES) {
      const srcPath = path.join(REPO_ROOT, entry);
      if (!fs.existsSync(srcPath)) {
        throw new Error(`Missing required release entry: ${srcPath}`);
      }
      copyEntryNoSymlink(srcPath, path.join(stagePkgDir, entry));
    }

    if (process.platform !== 'win32') {
      const stagedCliPath = path.join(stagePkgDir, 'bin', 'agy-guise.mjs');
      if (fs.existsSync(stagedCliPath)) {
        fs.chmodSync(stagedCliPath, 0o755);
      }
    }

    const versionedZipName = `agy-guise-${tag}.zip`;
    const latestZipName = 'agy-guise.zip';
    const versionedTarName = `agy-guise-${tag}.tar.gz`;
    const latestTarName = 'agy-guise.tar.gz';

    const versionedZipPath = path.join(distDir, versionedZipName);
    const latestZipPath = path.join(distDir, latestZipName);
    const versionedTarPath = path.join(distDir, versionedTarName);
    const latestTarPath = path.join(distDir, latestTarName);

    createZipArchive(stageRoot, stagePkgDir, versionedZipPath);
    fs.copyFileSync(versionedZipPath, latestZipPath);

    createTarGzArchive(stageRoot, versionedTarPath);
    fs.copyFileSync(versionedTarPath, latestTarPath);

    const installPs1Src = path.join(REPO_ROOT, 'scripts', 'install.ps1');
    const installPs1Dest = path.join(distDir, 'install.ps1');
    const installPs1Content = fs.readFileSync(installPs1Src, 'utf8').replace(/^\uFEFF/, '');
    checkAsciiSafe(installPs1Content, 'dist/install.ps1');
    fs.writeFileSync(installPs1Dest, installPs1Content, 'utf8');

    const installShSrc = path.join(REPO_ROOT, 'scripts', 'install.sh');
    const installShDest = path.join(distDir, 'install.sh');
    const installShContent = normalizeUnixText(fs.readFileSync(installShSrc, 'utf8'));
    fs.writeFileSync(installShDest, installShContent, 'utf8');
    if (process.platform !== 'win32') {
      fs.chmodSync(installShDest, 0o755);
    }

    const artifactNames = [
      versionedZipName,
      latestZipName,
      versionedTarName,
      latestTarName,
      'install.ps1',
      'install.sh',
    ];

    const sumLines = [];
    console.log(`[pack-release] Built AGY Guise ${tag} artifacts in dist/:`);
    for (const name of artifactNames) {
      const filePath = path.join(distDir, name);
      const size = fs.statSync(filePath).size;
      const digest = sha256File(filePath);
      sumLines.push(`${digest}  ${name}`);
      console.log(`  - ${name} | ${formatBytes(size)} | sha256:${digest}`);
    }

    const shaSumsPath = path.join(distDir, 'SHA256SUMS.txt');
    fs.writeFileSync(shaSumsPath, `${sumLines.join('\n')}\n`, 'utf8');
    console.log(`  - SHA256SUMS.txt | ${formatBytes(fs.statSync(shaSumsPath).size)}`);
  } finally {
    if (fs.existsSync(stageRoot)) {
      fs.rmSync(stageRoot, { recursive: true, force: true });
    }
  }
}

main();
