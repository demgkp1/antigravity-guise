import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  getConfigPath,
  getDefaultConfigDir,
  readConfig,
  resetConfig,
  writeConfig,
} from '../../src/config/store.mjs';
import {
  clearWallpaper,
  readWallpaper,
  writeWallpaper,
} from '../../src/config/wallpaper-store.mjs';
import { BUILD_VERSION } from '../../src/daemon/builder.mjs';
import { startDaemon } from '../../src/daemon/index.mjs';
import { createUpdateManager } from '../../src/installer/updater.mjs';
import { parsePanelPort, startPanelServer } from '../../src/panel/server.mjs';

const MAX_LOG_BYTES = 512 * 1024;
const KEEP_LOG_BYTES = 64 * 1024;

function createFileLogger(logPath) {
  const dir = path.dirname(logPath);

  const rotateIfNeeded = () => {
    try {
      const stat = fs.statSync(logPath);
      if (stat.size <= MAX_LOG_BYTES) return;
      const buf = fs.readFileSync(logPath);
      const tail = buf.subarray(Math.max(0, buf.length - KEEP_LOG_BYTES));
      fs.writeFileSync(logPath, tail);
    } catch {}
  };

  const writeLine = (level, message, extra) => {
    try {
      fs.mkdirSync(dir, { recursive: true });
      rotateIfNeeded();
      const detail =
        extra instanceof Error
          ? ` ${extra.stack || extra.message}`
          : extra !== undefined
            ? ` ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`
            : '';
      const line = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}${detail}\n`;
      fs.appendFileSync(logPath, line, 'utf8');
    } catch {}
  };

  return {
    info: (msg, extra) => writeLine('info', msg, extra),
    warn: (msg, extra) => writeLine('warn', msg, extra),
    error: (msg, extra) => writeLine('error', msg, extra),
  };
}

function closeHttpServer(server) {
  if (!server) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 1500);
    if (typeof timer.unref === 'function') timer.unref();
    server.close(() => {
      clearTimeout(timer);
      resolve();
    });
    server.closeIdleConnections?.();
  });
}

function parsePreviewArg(argv) {
  const idx = argv.findIndex((arg) => arg === '--preview' || arg.startsWith('--preview='));
  if (idx === -1) return null;
  const raw = argv[idx];
  if (raw.startsWith('--preview=')) {
    return raw.slice('--preview='.length);
  }
  const next = argv[idx + 1];
  return next && !next.startsWith('-') ? next : undefined;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg === '--preview' || arg.startsWith('--preview='))) {
    const previewArg = parsePreviewArg(args);
    const port = parsePanelPort(previewArg ?? '0', true);
    const panelServer = await startPanelServer({ port, preview: true });
    const addr = panelServer.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : port;
    console.log(`[preview] http://127.0.0.1:${actualPort}/`);

    let closing = false;
    const stopPreview = () => {
      if (closing) return;
      closing = true;
      closeHttpServer(panelServer).finally(() => process.exit(0));
    };
    process.on('SIGINT', stopPreview);
    process.on('SIGTERM', stopPreview);
    return;
  }

  const configDir = getDefaultConfigDir();
  const configPath = getConfigPath(configDir);
  const logPath = path.join(configDir, 'daemon.log');
  const logger = createFileLogger(logPath);

  // Release Windows CWD handle on the plugin directory so upgrades do not hit EBUSY
  try {
    process.chdir(os.homedir());
  } catch {}

  logger.info('Starting AGY Guise sidecar daemon', { pid: process.pid, configDir });

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception in sidecar daemon', err);
  });
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection in sidecar daemon', reason);
  });

  let daemon = null;
  let panelServer = null;
  let updateManager = null;

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`Stopping AGY Guise sidecar daemon (${signal})`);
    await Promise.allSettled([
      Promise.resolve().then(() => updateManager?.stop?.()),
      closeHttpServer(panelServer),
      daemon ? daemon.stop() : Promise.resolve(),
    ]);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  updateManager = createUpdateManager({
    configDir,
    currentVersion: BUILD_VERSION,
    detachedInstall: true,
    logger,
    onRestart: () => {
      const t = setTimeout(() => {
        void shutdown('UPDATE_RESTART');
      }, 250);
      if (typeof t.unref === 'function') t.unref();
    },
  });

  let assetOrigin = '';
  const envPort = process.env.ANTIGRAVITY_SIDECAR_WEB_PORT;
  if (envPort && String(envPort).trim()) {
    const panelPort = parsePanelPort(envPort, false);
    panelServer = await startPanelServer({
      port: panelPort,
      preview: false,
      uiToken: process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN || '',
      actions: {
        readConfig: () => readConfig(configPath),
        writeConfig: (patch) => writeConfig(patch, configPath),
        resetConfig: () => resetConfig(configPath),
        readWallpaper: () => readWallpaper(configDir),
        writeWallpaper: (dataUrl) => writeWallpaper(dataUrl, configDir),
        clearWallpaper: () => clearWallpaper(configDir),
        getRuntimeState: () =>
          daemon
            ? daemon.getState()
            : { connected: false, port: null, targetCount: 0, targets: [] },
        onConfigUpdated: (cfg) => (daemon ? daemon.broadcastNow(cfg) : undefined),
        onWallpaperUpdated: (asset) => (daemon ? daemon.broadcastWallpaperNow(asset) : undefined),
        triggerMascotAction: (action) =>
          daemon
            ? daemon.triggerMascotAction(action)
            : { ok: false, triggered: 0, reason: 'starting' },
        getUpdateState: () => updateManager.getState(),
        checkUpdate: (opts) => updateManager.checkForUpdate(opts),
        applyUpdate: () => updateManager.performUpdate(),
      },
    });
    const actualPort = panelServer?.address?.()?.port || panelPort;
    if (actualPort) assetOrigin = `http://127.0.0.1:${actualPort}`;
    logger.info('AGY Guise panel server listening', { port: actualPort });
  }

  try {
    daemon = await startDaemon({ configDir, logger, handleSignals: false, updateManager, assetOrigin });
    if (shuttingDown) {
      await daemon.stop().catch(() => {});
    } else {
      updateManager.startBackgroundCheck();
    }
  } catch (err) {
    logger.error('Failed to start CDP daemon', err);
    if (!panelServer) {
      throw err;
    }
  }
}

main().catch((err) => {
  try {
    const logPath = path.join(getDefaultConfigDir(), 'daemon.log');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.appendFileSync(
      logPath,
      `[${new Date().toISOString()}] [ERROR] Fatal startup error: ${err?.stack || err}\n`,
      'utf8',
    );
  } catch {}
  process.exit(1);
});
