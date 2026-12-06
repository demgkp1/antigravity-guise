import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getDefaultConfigDir } from '../../src/config/store.mjs';
import { startDaemon } from '../../src/daemon/index.mjs';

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

async function main() {
  const configDir = getDefaultConfigDir();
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

  await startDaemon({ configDir, logger });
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
