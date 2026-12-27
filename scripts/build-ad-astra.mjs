#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VENDOR_DIR = path.join(ROOT, 'vendor', 'ad-astra');

function runNpm(args) {
  console.log(`[build-ad-astra] npm ${args.join(' ')}`);
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/d', '/s', '/c', 'npm', ...args], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    return;
  }
  execFileSync('npm', args, {
    cwd: ROOT,
    stdio: 'inherit',
  });
}

runNpm(['-w', '@ad-astra/design-tokens', 'run', 'build']);
runNpm(['-w', '@ad-astra/host-overlay', 'run', 'build:overlay']);
runNpm(['-w', '@ad-astra/mcp-studio', 'run', 'build']);

mkdirSync(VENDOR_DIR, { recursive: true });

const ARTIFACTS = [
  ['packages/host-overlay/dist/overlay.js', 'overlay.js'],
  ['packages/host-overlay/dist/overlay.css', 'overlay.css'],
  ['packages/mcp-studio/dist/server.mjs', 'server.mjs'],
  ['packages/mcp-studio/dist/studio.html', 'studio.html'],
  ['packages/mcp-studio/dist/studio-core.mjs', 'studio-core.mjs'],
];

for (const [relSrc, destName] of ARTIFACTS) {
  const srcPath = path.join(ROOT, relSrc);
  const destPath = path.join(VENDOR_DIR, destName);
  const st = statSync(srcPath);
  if (!st.isFile() || st.size === 0) {
    throw new Error(`[build-ad-astra] Missing or empty build artifact: ${srcPath}`);
  }
  copyFileSync(srcPath, destPath);
  console.log(`[build-ad-astra] Copied ${destName} (${(st.size / 1024).toFixed(1)} KB)`);
}

const PANEL_SRC_DIR = path.join(ROOT, 'packages', 'mcp-studio', 'dist-panel');
const PANEL_DEST_DIR = path.join(VENDOR_DIR, 'panel-studio');
const panelSrcStat = statSync(PANEL_SRC_DIR);
if (!panelSrcStat.isDirectory()) {
  throw new Error(`[build-ad-astra] Missing panel-studio build directory: ${PANEL_SRC_DIR}`);
}
rmSync(PANEL_DEST_DIR, { recursive: true, force: true });
cpSync(PANEL_SRC_DIR, PANEL_DEST_DIR, { recursive: true });

const panelHtmlPath = path.join(PANEL_DEST_DIR, 'studio.html');
const panelHtmlStat = statSync(panelHtmlPath);
if (!panelHtmlStat.isFile() || panelHtmlStat.size === 0) {
  throw new Error(`[build-ad-astra] Missing or empty panel-studio HTML: ${panelHtmlPath}`);
}

const panelAssetsDir = path.join(PANEL_DEST_DIR, 'assets');
const panelAssetsStat = statSync(panelAssetsDir);
const panelAssetFiles = panelAssetsStat.isDirectory() ? readdirSync(panelAssetsDir) : [];
if (panelAssetFiles.length === 0) {
  throw new Error(`[build-ad-astra] Empty or missing panel-studio assets directory: ${panelAssetsDir}`);
}
console.log(
  `[build-ad-astra] Copied panel-studio/ (studio.html ${(panelHtmlStat.size / 1024).toFixed(1)} KB, ${panelAssetFiles.length} assets)`
);

console.log(`[build-ad-astra] Done -> ${VENDOR_DIR}`);
