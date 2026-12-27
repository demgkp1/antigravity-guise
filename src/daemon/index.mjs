import fs from 'node:fs';
import path from 'node:path';
import { CdpClient } from '../cdp/client.mjs';
import {
  fetchVersion,
  getDevToolsActivePortPath,
  isEligibleTarget,
  listEligibleTargets,
  readDevToolsActivePort,
  watchDevToolsPort,
} from '../cdp/discovery.mjs';
import {
  getConfigPath,
  getDefaultConfigDir,
  readConfig,
  resetConfig,
  sanitizeConfig,
  watchConfig,
  writeConfig,
} from '../config/store.mjs';
import {
  clearWallpaper,
  readWallpaper,
  writeWallpaper,
} from '../config/wallpaper-store.mjs';
import {
  BINDING_NAME,
  TEARDOWN_EXPRESSION,
  buildInjectionBundle,
  loadBrowserSources,
  serializeBootstrapJson,
} from './builder.mjs';
import {
  AD_ASTRA_TEARDOWN_EXPRESSION,
  buildAdAstraInjectionBundle,
  getAdAstraConfigPath,
  hasAdAstraArtifacts,
  readAdAstraConfig,
  watchAdAstraConfig,
  writeAdAstraConfig,
  writeAdAstraRuntimeState,
} from './ad-astra-bridge.mjs';

const DEFER_RETRY_DELAY_MS = 400;
const DEFER_MAX_RETRIES = 8;
const TARGET_POLL_INTERVAL_MS = 4000;
const TRANSIENT_RETRY_LADDER_MS = [3000, 6000, 12000, 30000];
const SKIPPED_RETRY_LADDER_MS = [5000, 10000, 20000, 30000, 60000];

export function computeTargetRetryDelayMs(status, attempts = 1) {
  const ladder =
    status === 'skipped-non-host' || status === 'skipped-non-top'
      ? SKIPPED_RETRY_LADDER_MS
      : TRANSIENT_RETRY_LADDER_MS;
  const normalized = Number.isFinite(attempts) ? Math.floor(attempts) : 1;
  const index = Math.max(0, Math.min(ladder.length - 1, normalized - 1));
  return ladder[index];
}

function sleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (typeof timer.unref === 'function') timer.unref();
  });
}

const ASSET_ORIGIN_RE = /^http:\/\/127\.0\.0\.1:\d{1,5}$/;
const MAX_AD_ASTRA_PATCH_PAYLOAD_BYTES = 32 * 1024;
const MAX_AD_ASTRA_PATCH_KEYS = 64;
const MAX_AD_ASTRA_PATCH_DEPTH = 5;
const DISALLOWED_AD_ASTRA_PATCH_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'schemaVersion',
  'revision',
  'updatedAt',
]);
const AD_ASTRA_OBJECT_FIELDS = new Set([
  'schedule',
  'telemetry',
  'typography',
  'customEpigraphs',
  'pendingCommand',
]);

function cloneBoundedPatchValue(value, depth = 0) {
  if (depth > MAX_AD_ASTRA_PATCH_DEPTH) return undefined;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_AD_ASTRA_PATCH_KEYS) return undefined;
    const out = [];
    for (const item of value) {
      const cloned = cloneBoundedPatchValue(item, depth + 1);
      if (cloned !== undefined) out.push(cloned);
    }
    return out;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length > MAX_AD_ASTRA_PATCH_KEYS) return undefined;
    const out = {};
    for (const key of keys) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      const cloned = cloneBoundedPatchValue(value[key], depth + 1);
      if (cloned !== undefined) out[key] = cloned;
    }
    return out;
  }
  return undefined;
}

function sanitizeAdAstraBindingPatch(rawPatch) {
  if (!rawPatch || typeof rawPatch !== 'object' || Array.isArray(rawPatch)) {
    return null;
  }
  const keys = Object.keys(rawPatch);
  if (keys.length === 0 || keys.length > MAX_AD_ASTRA_PATCH_KEYS) {
    return null;
  }
  const clean = {};
  for (const key of keys) {
    if (DISALLOWED_AD_ASTRA_PATCH_KEYS.has(key)) continue;
    const val = rawPatch[key];
    if (val === undefined) continue;
    if (key === 'enabled' && typeof val !== 'boolean') continue;
    if (key === 'preset' && typeof val !== 'string') continue;
    if (AD_ASTRA_OBJECT_FIELDS.has(key)) {
      if (key === 'pendingCommand' && val === null) {
        clean[key] = null;
        continue;
      }
      if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    }
    const cloned = cloneBoundedPatchValue(val, 1);
    if (cloned !== undefined) {
      clean[key] = cloned;
    }
  }
  return Object.keys(clean).length > 0 ? clean : null;
}

function sanitizeAssetOrigin(value) {
  if (typeof value !== 'string') return '';
  return ASSET_ORIGIN_RE.test(value) ? value : '';
}

function resolveOptions(options = {}) {
  const configDir = options.configDir
    ? path.resolve(options.configDir)
    : options.configPath
      ? path.dirname(path.resolve(options.configPath))
      : getDefaultConfigDir();
  const configPath = options.configPath ? path.resolve(options.configPath) : getConfigPath(configDir);
  const pidPath = path.join(configDir, '.daemon.pid');
  const scriptsPath = path.join(configDir, '.scripts.json');
  const adAstraHome = options.adAstraHome ? path.resolve(options.adAstraHome) : undefined;
  const adAstraConfigPath = options.adAstraConfigPath
    ? path.resolve(options.adAstraConfigPath)
    : getAdAstraConfigPath(adAstraHome);
  return {
    configDir,
    configPath,
    pidPath,
    scriptsPath,
    adAstraHome,
    adAstraConfigPath,
    portFilePath: options.portFilePath,
    rootDir: options.rootDir,
    assetOrigin: sanitizeAssetOrigin(options.assetOrigin),
    handleSignals: options.handleSignals !== false,
    logger: options.logger || null,
    updateManager: options.updateManager || null,
  };
}

function logMessage(logger, level, message, extra) {
  if (!logger || typeof logger[level] !== 'function') return;
  try {
    logger[level](message, extra);
  } catch {}
}

function readJsonFileSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeJsonFileSafe(filePath, data) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  } catch {}
}

function removeFileSafe(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {}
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

function buildUpdateConfigExpression(config) {
  const json = serializeBootstrapJson(sanitizeConfig(config));
  return `(function() {
  if (typeof window !== 'undefined' && window.__agyGuise && typeof window.__agyGuise.updateConfig === 'function') {
    window.__agyGuise.updateConfig(${json});
    return true;
  }
  return false;
})();`;
}

function buildAdAstraApplyConfigExpression(astraConfig) {
  const json = serializeBootstrapJson(astraConfig);
  return `(function() {
  if (typeof window !== 'undefined' && window.__AD_ASTRA__ && typeof window.__AD_ASTRA__.__applyExternalConfig === 'function') {
    window.__AD_ASTRA__.__applyExternalConfig(${json});
    return true;
  }
  return false;
})();`;
}

function buildSetWallpaperAssetExpression(asset) {
  const idJson = serializeBootstrapJson(asset && typeof asset.id === 'string' ? asset.id : '');
  const dataUrlJson = serializeBootstrapJson(
    asset && typeof asset.dataUrl === 'string' ? asset.dataUrl : '',
  );
  return `(function() {
  if (typeof window !== 'undefined' && window.__agyGuise && typeof window.__agyGuise.setWallpaperAsset === 'function') {
    window.__agyGuise.setWallpaperAsset(${idJson}, ${dataUrlJson});
    return true;
  }
  return false;
})();`;
}

async function pushWallpaperToClient(client, asset) {
  if (!client || !client.connected) return false;
  const expression = buildSetWallpaperAssetExpression(asset);
  const res = await client.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
  });
  if (res?.exceptionDetails) {
    return false;
  }
  return Boolean(res?.result?.value);
}

function buildSetUpdateStateExpression(state) {
  const json = serializeBootstrapJson(state ?? null);
  return `(function() {
  if (typeof window !== 'undefined' && window.__agyGuise && typeof window.__agyGuise.setUpdateState === 'function') {
    window.__agyGuise.setUpdateState(${json});
    return true;
  }
  return false;
})();`;
}

async function pushUpdateStateToClient(client, state) {
  if (!client || !client.connected) return false;
  const expression = buildSetUpdateStateExpression(state);
  const res = await client.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
  });
  if (res?.exceptionDetails) {
    return false;
  }
  return Boolean(res?.result?.value);
}

async function registerPersistentScript(client, expression, previousIdentifier = null) {
  if (previousIdentifier) {
    await client
      .send('Page.removeScriptToEvaluateOnNewDocument', { identifier: previousIdentifier })
      .catch(() => {});
  }
  try {
    const res = await client.send('Page.addScriptToEvaluateOnNewDocument', { source: expression });
    return res?.identifier || null;
  } catch {
    return null;
  }
}

async function evaluateWithDeferRetry(
  client,
  expression,
  isAborted = () => false,
  evalOptions = {},
) {
  let attempt = 0;
  while (true) {
    if (isAborted() || !client.connected) {
      return { status: 'aborted' };
    }

    const evalParams = {
      expression,
      returnByValue: true,
    };
    if (evalOptions && evalOptions.allowUnsafeEvalBlockedByCSP) {
      evalParams.allowUnsafeEvalBlockedByCSP = true;
    }

    const res = await client.send('Runtime.evaluate', evalParams);

    if (res?.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Runtime.evaluate exception';
      return { status: 'error', error: desc };
    }

    const value = res?.result?.value;
    const status = value && typeof value === 'object' ? value.status : undefined;

    if (status === 'defer' && attempt < DEFER_MAX_RETRIES) {
      attempt += 1;
      await sleep(DEFER_RETRY_DELAY_MS);
      continue;
    }

    return {
      status: status || 'injected',
      value,
      retries: attempt,
    };
  }
}

async function attachAndInjectTarget(client, bundle, options = {}) {
  await client.send('Page.enable');
  await client.send('Runtime.enable');

  // Binding may not be supported on every target; do not block injection
  await client.send('Runtime.addBinding', { name: BINDING_NAME }).catch(() => {});

  const evalExpression =
    typeof bundle === 'string'
      ? bundle
      : bundle.evalExpression ?? bundle.expression ?? bundle.code;
  const persistentExpression =
    typeof options.persistentExpression === 'string'
      ? options.persistentExpression
      : typeof bundle === 'string'
        ? bundle
        : bundle.newDocumentCode ?? bundle.persistentExpression ?? evalExpression;

  const identifier = await registerPersistentScript(
    client,
    persistentExpression,
    options.previousIdentifier || null,
  );

  const evalOutcome = await evaluateWithDeferRetry(
    client,
    evalExpression,
    options.isAborted || (() => false),
    options.evalOptions,
  );

  return {
    identifier,
    ...evalOutcome,
  };
}

export async function runOnce(options = {}) {
  const opts = resolveOptions(options);
  const portInfo = readDevToolsActivePort(opts.portFilePath);
  if (!portInfo) {
    return {
      ok: false,
      reason: 'no-port',
      port: null,
      injected: 0,
      skipped: 0,
      failed: 0,
      total: 0,
      results: [],
    };
  }

  const config = readConfig(opts.configPath);
  let useAdAstra = false;
  let astraBundle = null;
  if (config.engineMode === 'ad-astra') {
    if (hasAdAstraArtifacts(opts.rootDir)) {
      try {
        const astraConfig = readAdAstraConfig(opts.adAstraConfigPath);
        const evalBundle = buildAdAstraInjectionBundle(astraConfig, {
          rootDir: opts.rootDir,
          isNewDocument: false,
        });
        const newDocumentBundle = buildAdAstraInjectionBundle(astraConfig, {
          rootDir: opts.rootDir,
          isNewDocument: true,
        });
        astraBundle = {
          ...evalBundle,
          newDocumentCode: newDocumentBundle.code,
        };
        useAdAstra = true;
      } catch (err) {
        logMessage(
          opts.logger,
          'warn',
          `Failed to build Ad Astra bundle; falling back to agy-guise: ${err?.message || err}`,
        );
      }
    } else {
      const warnMsg =
        'Ad Astra artifacts missing under vendor/ad-astra/; falling back to agy-guise';
      if (opts.logger) {
        logMessage(opts.logger, 'warn', warnMsg);
      } else {
        console.warn(`[agy-guise] ${warnMsg}`);
      }
    }
  }

  const sources = useAdAstra ? null : loadBrowserSources(opts.rootDir);
  const bundle = useAdAstra
    ? null
    : buildInjectionBundle(config, { sources, assetOrigin: opts.assetOrigin });
  const activeBundle = useAdAstra ? astraBundle : bundle;
  const targets = await listEligibleTargets(portInfo.port, {
    engineMode: useAdAstra ? 'ad-astra' : 'guise',
  });
  const persistedScripts = readJsonFileSafe(opts.scriptsPath) || {};

  let injected = 0;
  let skipped = 0;
  let failed = 0;
  const results = [];

  for (const target of targets) {
    const client = new CdpClient(target.webSocketDebuggerUrl);
    try {
      await client.connect();
      if (useAdAstra) {
        await client
          .send('Runtime.evaluate', {
            expression: TEARDOWN_EXPRESSION,
            returnByValue: true,
          })
          .catch(() => {});
      }
      const outcome = await attachAndInjectTarget(client, activeBundle, {
        previousIdentifier: persistedScripts[target.id] || null,
        evalOptions: useAdAstra ? { allowUnsafeEvalBlockedByCSP: true } : undefined,
      });

      if (outcome.identifier) {
        persistedScripts[target.id] = outcome.identifier;
      }

      if (outcome.status === 'skipped-non-host' || outcome.status === 'skipped-non-top') {
        skipped += 1;
      } else if (outcome.status === 'error' || outcome.status === 'aborted') {
        failed += 1;
      } else {
        injected += 1;
        if (!useAdAstra) {
          const asset = readWallpaper(opts.configDir);
          if (asset || config.bgWallpaperId) {
            await pushWallpaperToClient(client, asset).catch(() => {});
          }
        }
      }
      results.push({ id: target.id, title: target.title, url: target.url, ...outcome });
    } catch (err) {
      failed += 1;
      results.push({
        id: target.id,
        title: target.title,
        url: target.url,
        status: 'error',
        error: err?.message || String(err),
      });
    } finally {
      client.close();
    }
  }

  writeJsonFileSafe(opts.scriptsPath, persistedScripts);

  if (useAdAstra) {
    try {
      writeAdAstraRuntimeState(
        {
          active: true,
          connectedTargets: injected,
          syncedAt: new Date().toISOString(),
          daemonPid: process.pid,
          rootDir: opts.rootDir,
        },
        opts.adAstraHome,
      );
    } catch {}
  }

  return {
    ok: true,
    port: portInfo.port,
    engineMode: useAdAstra ? 'ad-astra' : 'guise',
    codeHash: activeBundle.codeHash,
    injected,
    skipped,
    failed,
    total: targets.length,
    results,
  };
}

export async function removeAll(options = {}) {
  const opts = resolveOptions(options);
  const portInfo = readDevToolsActivePort(opts.portFilePath);
  if (!portInfo) {
    return {
      ok: false,
      reason: 'no-port',
      port: null,
      removed: 0,
      failed: 0,
      total: 0,
    };
  }

  const targets = await listEligibleTargets(portInfo.port);
  const persistedScripts = {
    ...(readJsonFileSafe(opts.scriptsPath) || {}),
    ...(options.scriptIdentifiers && typeof options.scriptIdentifiers === 'object'
      ? options.scriptIdentifiers
      : {}),
  };

  let removed = 0;
  let failed = 0;

  for (const target of targets) {
    const client = new CdpClient(target.webSocketDebuggerUrl);
    try {
      await client.connect();
      await client.send('Page.enable').catch(() => {});
      await client.send('Runtime.enable').catch(() => {});

      const knownId = persistedScripts[target.id];
      if (knownId) {
        await client
          .send('Page.removeScriptToEvaluateOnNewDocument', { identifier: knownId })
          .catch(() => {});
      }

      const guiseEvalRes = await client.send('Runtime.evaluate', {
        expression: TEARDOWN_EXPRESSION,
        returnByValue: true,
      });
      const astraEvalRes = await client.send('Runtime.evaluate', {
        expression: AD_ASTRA_TEARDOWN_EXPRESSION,
        returnByValue: true,
        allowUnsafeEvalBlockedByCSP: true,
      });

      if (guiseEvalRes?.exceptionDetails || astraEvalRes?.exceptionDetails) {
        failed += 1;
      } else {
        removed += 1;
      }
    } catch {
      failed += 1;
    } finally {
      client.close();
    }
  }

  removeFileSafe(opts.scriptsPath);

  try {
    writeAdAstraRuntimeState(
      {
        active: false,
        connectedTargets: 0,
        syncedAt: new Date().toISOString(),
        daemonPid: null,
        rootDir: opts.rootDir,
      },
      opts.adAstraHome,
    );
  } catch {}

  return {
    ok: true,
    port: portInfo.port,
    removed,
    failed,
    total: targets.length,
  };
}

export async function getStatus(options = {}) {
  const opts = resolveOptions(options);
  const config = readConfig(opts.configPath);
  const pidInfo = readJsonFileSafe(opts.pidPath);
  const pid = Number.isInteger(pidInfo?.pid) ? pidInfo.pid : null;
  const daemonRunning = pid ? isProcessAlive(pid) : false;

  const portInfo = readDevToolsActivePort(opts.portFilePath);
  const version = portInfo ? await fetchVersion(portInfo.port) : null;
  const targets = portInfo
    ? await listEligibleTargets(portInfo.port, { engineMode: config.engineMode })
    : [];

  return {
    configPath: opts.configPath,
    config,
    daemon: {
      running: daemonRunning,
      pid: daemonRunning ? pid : null,
      startedAt: daemonRunning ? pidInfo?.startedAt ?? null : null,
      pidFile: opts.pidPath,
    },
    cdp: {
      portFile: portInfo?.filePath ?? getDevToolsActivePortPath(),
      port: portInfo?.port ?? null,
      wsPath: portInfo?.wsPath ?? null,
      reachable: Boolean(version),
      browser: version?.Browser ?? null,
      eligibleTargets: targets.map((t) => ({
        id: t.id,
        title: t.title || '',
        url: t.url || '',
      })),
    },
  };
}

export async function startDaemon(options = {}) {
  const opts = resolveOptions(options);
  const updateManager = opts.updateManager || null;
  let stopped = false;

  let currentConfig = readConfig(opts.configPath);
  let lastConfigSerialized = JSON.stringify(currentConfig);
  const sources = loadBrowserSources(opts.rootDir);
  let currentBundle = buildInjectionBundle(currentConfig, {
    sources,
    updateState: updateManager?.getState?.() || null,
    assetOrigin: opts.assetOrigin,
  });

  let currentAstraConfig = readAdAstraConfig(opts.adAstraConfigPath);
  let lastAstraConfigSerialized = JSON.stringify(currentAstraConfig);
  let currentAdAstraBundle = null;
  let adAstraConfigWatcher = null;

  const resolveEffectiveEngineMode = (config) => {
    if (config?.engineMode === 'ad-astra') {
      if (hasAdAstraArtifacts(opts.rootDir)) {
        return 'ad-astra';
      }
      logMessage(
        opts.logger,
        'warn',
        'Ad Astra artifacts missing under vendor/ad-astra/; falling back to agy-guise',
      );
    }
    return 'guise';
  };

  const buildActiveAdAstraBundle = () => {
    try {
      const evalBundle = buildAdAstraInjectionBundle(currentAstraConfig, {
        rootDir: opts.rootDir,
        isNewDocument: false,
      });
      const newDocumentBundle = buildAdAstraInjectionBundle(currentAstraConfig, {
        rootDir: opts.rootDir,
        isNewDocument: true,
      });
      return {
        ...evalBundle,
        newDocumentCode: newDocumentBundle.code,
      };
    } catch (err) {
      logMessage(
        opts.logger,
        'warn',
        `Failed to build Ad Astra injection bundle; falling back to agy-guise: ${err?.message || err}`,
      );
      return null;
    }
  };

  let activeEngineMode = resolveEffectiveEngineMode(currentConfig);
  if (activeEngineMode === 'ad-astra') {
    currentAdAstraBundle = buildActiveAdAstraBundle();
    if (!currentAdAstraBundle) {
      activeEngineMode = 'guise';
    }
  }
  let hasActivatedAdAstra = activeEngineMode === 'ad-astra';

  let currentPortInfo = readDevToolsActivePort(opts.portFilePath);
  let browserClient = null;
  let browserConnecting = false;

  /** @type {Map<string, { target: object, client: CdpClient, scriptIdentifier: string | null, loadCheckTimer: ReturnType<typeof setTimeout> | null }>} */
  const sessions = new Map();
  const attachingTargets = new Set();
  const retryBackoff = new Map();
  const persistedScripts = readJsonFileSafe(opts.scriptsPath) || {};

  let reconcileTimer = null;
  let reconciling = false;
  let reconcileQueued = false;

  const syncAdAstraRuntimeState = (active) => {
    if (!hasActivatedAdAstra && !active) return;
    if (active) hasActivatedAdAstra = true;
    try {
      writeAdAstraRuntimeState(
        {
          active: Boolean(active),
          connectedTargets: active ? sessions.size : 0,
          syncedAt: new Date().toISOString(),
          daemonPid: stopped ? null : process.pid,
          rootDir: opts.rootDir,
        },
        opts.adAstraHome,
      );
    } catch (err) {
      logMessage(opts.logger, 'warn', 'Failed to write Ad Astra runtime state', err);
    }
  };

  const persistScriptsMap = () => {
    const mapObj = { ...persistedScripts };
    for (const [id, session] of sessions.entries()) {
      if (session.scriptIdentifier) {
        mapObj[id] = session.scriptIdentifier;
      }
    }
    writeJsonFileSafe(opts.scriptsPath, mapObj);
  };

  const closeTargetSession = (targetId) => {
    const session = sessions.get(targetId);
    if (!session) return;
    sessions.delete(targetId);
    if (session.loadCheckTimer) {
      clearTimeout(session.loadCheckTimer);
      session.loadCheckTimer = null;
    }
    try {
      session.client.close();
    } catch {}
    if (activeEngineMode === 'ad-astra' && !stopped) {
      syncAdAstraRuntimeState(true);
    }
  };

  const recordTargetRetry = (target, status, error = null) => {
    if (stopped) return;
    const prev = retryBackoff.get(target.id);
    const attempts = (prev?.attempts || 0) + 1;
    const delay = computeTargetRetryDelayMs(status, attempts);
    retryBackoff.set(target.id, {
      status,
      attempts,
      nextRetryAt: Date.now() + delay,
      url: target.url || '',
      title: target.title || '',
    });
    if (attempts === 1 || prev?.status !== status) {
      const detail = error ? `: ${error}` : '';
      logMessage(
        opts.logger,
        'warn',
        `Target ${target.id} not mounted (${status})${detail}; retrying in ${delay}ms`,
      );
    }
  };

  const closeAllSessions = () => {
    for (const targetId of [...sessions.keys()]) {
      closeTargetSession(targetId);
    }
    if (browserClient) {
      try {
        browserClient.close();
      } catch {}
      browserClient = null;
    }
  };

  const pushWallpaperToTarget = async (target, asset) => {
    if (stopped) return false;
    const client =
      target && typeof target.send === 'function'
        ? target
        : target?.client || (target?.id ? sessions.get(target.id)?.client : null);
    if (!client || !client.connected) return false;
    return pushWallpaperToClient(client, asset);
  };

  const broadcastWallpaperAsset = async (asset) => {
    const activeSessions = [...sessions.entries()];
    await Promise.all(
      activeSessions.map(async ([targetId, session]) => {
        if (!session.client.connected) return;
        try {
          await pushWallpaperToTarget(session.target, asset);
        } catch (err) {
          logMessage(opts.logger, 'warn', `Failed to push wallpaper to target ${targetId}`, err);
        }
      }),
    );
  };

  const pushUpdateStateToTarget = async (target, state) => {
    if (stopped) return false;
    const client =
      target && typeof target.send === 'function'
        ? target
        : target?.client || (target?.id ? sessions.get(target.id)?.client : null);
    if (!client || !client.connected) return false;
    return pushUpdateStateToClient(client, state);
  };

  const pushUpdateStateToAllTargets = async (state) => {
    if (stopped) return;
    currentBundle = buildInjectionBundle(currentConfig, {
      sources,
      updateState: state ?? updateManager?.getState?.() ?? null,
      assetOrigin: opts.assetOrigin,
    });
    const activeSessions = [...sessions.entries()];
    await Promise.all(
      activeSessions.map(async ([targetId, session]) => {
        if (!session.client.connected) return;
        try {
          await pushUpdateStateToTarget(session.target, state ?? null);
        } catch (err) {
          logMessage(opts.logger, 'warn', `Failed to push update state to target ${targetId}`, err);
        }
      }),
    );
  };

  const closeAdAstraWatcher = () => {
    if (adAstraConfigWatcher) {
      try {
        adAstraConfigWatcher.close();
      } catch {}
      adAstraConfigWatcher = null;
    }
  };

  const switchTargetsToAdAstra = async () => {
    const activeSessions = [...sessions.entries()];
    await Promise.all(
      activeSessions.map(async ([targetId, session]) => {
        if (!session.client.connected || !currentAdAstraBundle) return;
        const stillEligible = isEligibleTarget(session.target, {
          engineMode: activeEngineMode,
        });
        try {
          if (!stillEligible) {
            if (session.scriptIdentifier) {
              await session.client
                .send('Page.removeScriptToEvaluateOnNewDocument', {
                  identifier: session.scriptIdentifier,
                })
                .catch(() => {});
              session.scriptIdentifier = null;
              delete persistedScripts[targetId];
            }
            await session.client
              .send('Runtime.evaluate', {
                expression: TEARDOWN_EXPRESSION,
                returnByValue: true,
              })
              .catch(() => {});
            closeTargetSession(targetId);
            return;
          }

          await session.client
            .send('Runtime.evaluate', {
              expression: TEARDOWN_EXPRESSION,
              returnByValue: true,
            })
            .catch(() => {});

          session.scriptIdentifier = await registerPersistentScript(
            session.client,
            currentAdAstraBundle.newDocumentCode,
            session.scriptIdentifier,
          );
          if (session.scriptIdentifier) {
            persistedScripts[targetId] = session.scriptIdentifier;
          }

          const outcome = await evaluateWithDeferRetry(
            session.client,
            currentAdAstraBundle.code,
            () => stopped,
            { allowUnsafeEvalBlockedByCSP: true },
          );
          if (outcome.status === 'injected' || outcome.status === 'updated') {
            retryBackoff.delete(targetId);
          } else {
            closeTargetSession(targetId);
            recordTargetRetry(session.target, outcome.status, outcome.error);
          }
        } catch (err) {
          logMessage(opts.logger, 'warn', `Failed to switch target ${targetId} to Ad Astra`, err);
          closeTargetSession(targetId);
          recordTargetRetry(session.target, 'error', err?.message || String(err));
        }
      }),
    );
    persistScriptsMap();
    syncAdAstraRuntimeState(true);
  };

  const switchTargetsToGuise = async () => {
    const activeSessions = [...sessions.entries()];
    await Promise.all(
      activeSessions.map(async ([targetId, session]) => {
        if (!session.client.connected) return;
        try {
          await session.client
            .send('Runtime.evaluate', {
              expression: AD_ASTRA_TEARDOWN_EXPRESSION,
              returnByValue: true,
              allowUnsafeEvalBlockedByCSP: true,
            })
            .catch(() => {});

          session.scriptIdentifier = await registerPersistentScript(
            session.client,
            currentBundle.expression,
            session.scriptIdentifier,
          );
          if (session.scriptIdentifier) {
            persistedScripts[targetId] = session.scriptIdentifier;
          }

          const outcome = await evaluateWithDeferRetry(
            session.client,
            currentBundle.expression,
            () => stopped,
          );
          if (
            outcome.status !== 'error' &&
            outcome.status !== 'aborted' &&
            outcome.status !== 'skipped-non-host'
          ) {
            const asset = readWallpaper(opts.configDir);
            if (asset || currentConfig.bgWallpaperId) {
              await pushWallpaperToTarget(session.target, asset).catch(() => {});
            }
          }
        } catch (err) {
          logMessage(opts.logger, 'warn', `Failed to switch target ${targetId} to agy-guise`, err);
        }
      }),
    );
    persistScriptsMap();
    syncAdAstraRuntimeState(false);
  };

  const broadcastAdAstraConfigUpdate = async (nextAstraConfig) => {
    if (stopped || activeEngineMode !== 'ad-astra') return;
    const serialized = JSON.stringify(nextAstraConfig);
    if (serialized === lastAstraConfigSerialized) return;
    lastAstraConfigSerialized = serialized;
    currentAstraConfig = nextAstraConfig;

    const nextBundle = buildActiveAdAstraBundle();
    if (!nextBundle) {
      activeEngineMode = 'guise';
      currentAdAstraBundle = null;
      closeAdAstraWatcher();
      retryBackoff.clear();
      await switchTargetsToGuise();
      await reconcileTargets();
      syncAdAstraRuntimeState(false);
      return;
    }
    currentAdAstraBundle = nextBundle;

    const applyExpr = buildAdAstraApplyConfigExpression(currentAstraConfig);
    const activeSessions = [...sessions.entries()];

    await Promise.all(
      activeSessions.map(async ([targetId, session]) => {
        if (!session.client.connected) return;
        try {
          session.scriptIdentifier = await registerPersistentScript(
            session.client,
            currentAdAstraBundle.newDocumentCode,
            session.scriptIdentifier,
          );
          if (session.scriptIdentifier) {
            persistedScripts[targetId] = session.scriptIdentifier;
          }

          const res = await session.client.send('Runtime.evaluate', {
            expression: applyExpr,
            returnByValue: true,
            allowUnsafeEvalBlockedByCSP: true,
          });
          if (res?.result?.value !== true) {
            await evaluateWithDeferRetry(
              session.client,
              currentAdAstraBundle.code,
              () => stopped,
              { allowUnsafeEvalBlockedByCSP: true },
            );
          }
        } catch (err) {
          logMessage(opts.logger, 'warn', `Failed to broadcast Ad Astra config to target ${targetId}`, err);
        }
      }),
    );

    persistScriptsMap();
    syncAdAstraRuntimeState(true);
  };

  const ensureAdAstraWatcher = () => {
    if (stopped || adAstraConfigWatcher || activeEngineMode !== 'ad-astra') return;
    adAstraConfigWatcher = watchAdAstraConfig((nextAstraConfig) => {
      if (stopped || activeEngineMode !== 'ad-astra') return;
      broadcastAdAstraConfigUpdate(nextAstraConfig).catch((err) => {
        logMessage(opts.logger, 'warn', 'Failed to handle Ad Astra config change', err);
      });
    }, opts.adAstraConfigPath);
  };

  if (activeEngineMode === 'ad-astra') {
    ensureAdAstraWatcher();
  }

  const broadcastConfigUpdate = async (nextConfig) => {
    const serialized = JSON.stringify(nextConfig);
    if (serialized === lastConfigSerialized) return;
    lastConfigSerialized = serialized;
    currentConfig = nextConfig;
    currentBundle = buildInjectionBundle(currentConfig, {
      sources,
      updateState: updateManager?.getState?.() || null,
      assetOrigin: opts.assetOrigin,
    });

    let nextEngineMode = resolveEffectiveEngineMode(currentConfig);
    if (nextEngineMode === 'ad-astra') {
      currentAstraConfig = readAdAstraConfig(opts.adAstraConfigPath);
      lastAstraConfigSerialized = JSON.stringify(currentAstraConfig);
      const nextAstraBundle = buildActiveAdAstraBundle();
      if (!nextAstraBundle) {
        nextEngineMode = 'guise';
        currentAdAstraBundle = null;
      } else {
        currentAdAstraBundle = nextAstraBundle;
      }
    }

    if (nextEngineMode !== activeEngineMode) {
      activeEngineMode = nextEngineMode;
      retryBackoff.clear();
      if (activeEngineMode === 'ad-astra') {
        hasActivatedAdAstra = true;
        ensureAdAstraWatcher();
        await switchTargetsToAdAstra();
        await reconcileTargets();
        syncAdAstraRuntimeState(true);
      } else {
        currentAdAstraBundle = null;
        closeAdAstraWatcher();
        await switchTargetsToGuise();
        await reconcileTargets();
        syncAdAstraRuntimeState(false);
      }
      return;
    }

    if (activeEngineMode === 'ad-astra') {
      return;
    }

    const updateExpr = buildUpdateConfigExpression(currentConfig);
    const activeSessions = [...sessions.entries()];

    await Promise.all(
      activeSessions.map(async ([targetId, session]) => {
        if (!session.client.connected) return;
        try {
          session.scriptIdentifier = await registerPersistentScript(
            session.client,
            currentBundle.expression,
            session.scriptIdentifier,
          );
          if (session.scriptIdentifier) {
            persistedScripts[targetId] = session.scriptIdentifier;
          }

          const res = await session.client.send('Runtime.evaluate', {
            expression: updateExpr,
            returnByValue: true,
          });
          if (res?.result?.value !== true) {
            const reinjectOutcome = await evaluateWithDeferRetry(
              session.client,
              currentBundle.expression,
              () => stopped,
            );
            if (
              reinjectOutcome.status !== 'error' &&
              reinjectOutcome.status !== 'aborted' &&
              reinjectOutcome.status !== 'skipped-non-host'
            ) {
              const asset = readWallpaper(opts.configDir);
              if (asset) {
                await pushWallpaperToTarget(session.target, asset).catch(() => {});
              }
            }
          }
        } catch (err) {
          logMessage(opts.logger, 'warn', `Failed to update config on target ${targetId}`, err);
        }
      }),
    );

    persistScriptsMap();
  };

  const handleBindingCalled = async (params) => {
    if (!params || params.name !== BINDING_NAME) return;
    if (typeof params.payload !== 'string') return;
    let payload;
    try {
      payload = JSON.parse(params.payload);
    } catch {
      return;
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;

    try {
      if (payload.type === 'patchConfig' && payload.patch && typeof payload.patch === 'object') {
        const nextConfig = writeConfig(payload.patch, opts.configPath);
        await broadcastConfigUpdate(nextConfig);
      } else if (
        payload.type === 'patchAdAstraConfig' &&
        payload.patch &&
        typeof payload.patch === 'object'
      ) {
        if (Buffer.byteLength(params.payload, 'utf8') > MAX_AD_ASTRA_PATCH_PAYLOAD_BYTES) {
          logMessage(opts.logger, 'warn', 'Rejected oversized patchAdAstraConfig binding payload');
          return;
        }
        const safePatch = sanitizeAdAstraBindingPatch(payload.patch);
        if (!safePatch) return;
        const nextAstraConfig = writeAdAstraConfig(safePatch, opts.adAstraConfigPath);
        await broadcastAdAstraConfigUpdate(nextAstraConfig);
      } else if (payload.type === 'resetConfig') {
        const nextConfig = resetConfig(opts.configPath);
        await broadcastConfigUpdate(nextConfig);
      } else if (payload.type === 'setWallpaper') {
        const saved = writeWallpaper(payload.dataUrl, opts.configDir);
        const basePatch =
          payload.patch && typeof payload.patch === 'object' && !Array.isArray(payload.patch)
            ? payload.patch
            : {};
        const nextConfig = writeConfig({ ...basePatch, bgWallpaperId: saved.id }, opts.configPath);
        await broadcastWallpaperAsset(saved);
        await broadcastConfigUpdate(nextConfig);
      } else if (payload.type === 'clearWallpaper') {
        clearWallpaper(opts.configDir);
        const basePatch =
          payload.patch && typeof payload.patch === 'object' && !Array.isArray(payload.patch)
            ? payload.patch
            : {};
        const nextConfig = writeConfig({ ...basePatch, bgWallpaperId: '' }, opts.configPath);
        await broadcastWallpaperAsset(null);
        await broadcastConfigUpdate(nextConfig);
      } else if (payload.type === 'checkUpdate') {
        await updateManager?.checkForUpdate?.({ force: true });
      } else if (payload.type === 'applyUpdate') {
        await updateManager?.performUpdate?.();
      }
    } catch (err) {
      logMessage(opts.logger, 'error', 'Failed to handle binding call', err);
    }
  };

  const attachTarget = async (target) => {
    if (stopped) return;
    if (sessions.has(target.id) || attachingTargets.has(target.id)) {
      return;
    }
    const existingBackoff = retryBackoff.get(target.id);
    if (existingBackoff && Date.now() < existingBackoff.nextRetryAt) {
      return;
    }

    attachingTargets.add(target.id);
    const client = new CdpClient(target.webSocketDebuggerUrl);

    const onClose = () => {
      const current = sessions.get(target.id);
      if (current && current.client === client) {
        if (current.loadCheckTimer) {
          clearTimeout(current.loadCheckTimer);
          current.loadCheckTimer = null;
        }
        sessions.delete(target.id);
        if (activeEngineMode === 'ad-astra' && !stopped) {
          syncAdAstraRuntimeState(true);
        }
      }
    };
    const onBinding = (params) => {
      handleBindingCalled(params);
    };

    client.on('close', onClose);
    client.on('error', () => {});
    client.on('Runtime.bindingCalled', onBinding);

    try {
      await client.connect();
      if (stopped) {
        client.close();
        return;
      }

      const session = {
        target,
        client,
        scriptIdentifier: persistedScripts[target.id] || null,
        loadCheckTimer: null,
      };
      sessions.set(target.id, session);

      const useAdAstra = activeEngineMode === 'ad-astra' && Boolean(currentAdAstraBundle);
      if (useAdAstra) {
        await client
          .send('Runtime.evaluate', {
            expression: TEARDOWN_EXPRESSION,
            returnByValue: true,
          })
          .catch(() => {});
      }

      const activeBundle = useAdAstra ? currentAdAstraBundle : currentBundle;
      const outcome = await attachAndInjectTarget(client, activeBundle, {
        previousIdentifier: session.scriptIdentifier,
        isAborted: () => stopped,
        evalOptions: useAdAstra ? { allowUnsafeEvalBlockedByCSP: true } : undefined,
      });

      if (outcome.identifier) {
        session.scriptIdentifier = outcome.identifier;
        persistedScripts[target.id] = outcome.identifier;
        persistScriptsMap();
      }

      if (outcome.status === 'injected' || outcome.status === 'updated') {
        retryBackoff.delete(target.id);
        logMessage(
          opts.logger,
          'info',
          `Injected target ${target.id} (${outcome.status}${useAdAstra ? ', ad-astra' : ''})`,
        );
        if (useAdAstra) {
          syncAdAstraRuntimeState(true);
        } else {
          const initialAsset = readWallpaper(opts.configDir);
          if (initialAsset || currentConfig.bgWallpaperId) {
            void pushWallpaperToTarget(target, initialAsset).catch((err) => {
              logMessage(opts.logger, 'warn', `Failed to push initial wallpaper to target ${target.id}`, err);
            });
          }
        }
        client.on('Page.loadEventFired', () => {
          if (stopped || !client.connected || sessions.get(target.id) !== session) return;
          if (session.loadCheckTimer) {
            clearTimeout(session.loadCheckTimer);
            session.loadCheckTimer = null;
          }
          const timer = setTimeout(async () => {
            if (session.loadCheckTimer === timer) {
              session.loadCheckTimer = null;
            }
            if (stopped || !client.connected || sessions.get(target.id) !== session) return;
            try {
              const isAstraNow = activeEngineMode === 'ad-astra' && Boolean(currentAdAstraBundle);
              const astraEnabled = Boolean(currentAstraConfig?.enabled);
              const checkExpr = isAstraNow
                ? `(function() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  var astraEnabled = ${astraEnabled ? 'true' : 'false'};
  return Boolean(window.__AD_ASTRA__) && Boolean(document.getElementById('adastra-runtime-loader-style')) && (!astraEnabled || document.documentElement?.getAttribute('data-astra-engine') === 'on');
})()`
                : 'Boolean(typeof window !== "undefined" && window.__agyGuise)';
              const checkRes = await client.send('Runtime.evaluate', {
                expression: checkExpr,
                returnByValue: true,
                ...(isAstraNow ? { allowUnsafeEvalBlockedByCSP: true } : {}),
              });
              if (stopped || !client.connected || sessions.get(target.id) !== session) return;
              if (checkRes?.result?.value === true) return;

              const reinjectExpr = isAstraNow
                ? currentAdAstraBundle.code
                : currentBundle.expression;
              const reloadOutcome = await evaluateWithDeferRetry(
                client,
                reinjectExpr,
                () => stopped || sessions.get(target.id) !== session,
                isAstraNow ? { allowUnsafeEvalBlockedByCSP: true } : undefined,
              );
              if (stopped || sessions.get(target.id) !== session) return;

              if (reloadOutcome.status === 'injected' || reloadOutcome.status === 'updated') {
                retryBackoff.delete(target.id);
                logMessage(
                  opts.logger,
                  'info',
                  `Re-injected target ${target.id} after load (${reloadOutcome.status}${isAstraNow ? ', ad-astra' : ''})`,
                );
                if (isAstraNow) {
                  syncAdAstraRuntimeState(true);
                } else {
                  const reloadAsset = readWallpaper(opts.configDir);
                  if (reloadAsset || currentConfig.bgWallpaperId) {
                    void pushWallpaperToTarget(target, reloadAsset).catch((err) => {
                      logMessage(opts.logger, 'warn', `Failed to push wallpaper after reload to target ${target.id}`, err);
                    });
                  }
                }
              } else {
                closeTargetSession(target.id);
                recordTargetRetry(target, reloadOutcome.status, reloadOutcome.error);
              }
            } catch (err) {
              if (stopped || sessions.get(target.id) !== session) return;
              closeTargetSession(target.id);
              recordTargetRetry(target, 'error', err?.message || String(err));
            }
          }, 500);
          if (typeof timer.unref === 'function') timer.unref();
          session.loadCheckTimer = timer;
        });
      } else {
        closeTargetSession(target.id);
        recordTargetRetry(target, outcome.status, outcome.error);
      }
    } catch (err) {
      closeTargetSession(target.id);
      try {
        client.close();
      } catch {}
      recordTargetRetry(target, 'error', err?.message || String(err));
    } finally {
      attachingTargets.delete(target.id);
    }
  };

  const ensureBrowserWs = async () => {
    if (stopped || !currentPortInfo || browserClient?.connected || browserConnecting) {
      return;
    }

    browserConnecting = true;
    try {
      let wsUrl = currentPortInfo.wsPath
        ? `ws://127.0.0.1:${currentPortInfo.port}${currentPortInfo.wsPath}`
        : null;

      if (!wsUrl) {
        const version = await fetchVersion(currentPortInfo.port);
        wsUrl = version?.webSocketDebuggerUrl || null;
      }

      if (!wsUrl || stopped) return;

      const client = new CdpClient(wsUrl);
      client.on('error', () => {});
      client.on('close', () => {
        if (browserClient === client) {
          browserClient = null;
        }
      });
      client.on('Target.targetCreated', () => {
        scheduleReconcile();
      });
      client.on('Target.targetInfoChanged', (params) => {
        const info = params?.targetInfo;
        const targetId = info?.targetId;
        if (targetId && retryBackoff.has(targetId)) {
          const backoff = retryBackoff.get(targetId);
          const urlChanged = typeof info.url === 'string' && info.url !== backoff.url;
          const titleChanged = typeof info.title === 'string' && info.title !== backoff.title;
          if (urlChanged || titleChanged) {
            retryBackoff.delete(targetId);
          }
        }
        scheduleReconcile();
      });
      client.on('Target.targetDestroyed', (params) => {
        if (params?.targetId) {
          retryBackoff.delete(params.targetId);
          closeTargetSession(params.targetId);
        }
      });

      await client.connect();
      if (stopped) {
        client.close();
        return;
      }

      browserClient = client;
      await client.send('Target.setDiscoverTargets', { discover: true }).catch(() => {});
    } catch {
      // CDP may not be ready yet; fallback poll will retry
    } finally {
      browserConnecting = false;
    }
  };

  const reconcileTargets = async () => {
    if (stopped) return;
    if (reconciling) {
      reconcileQueued = true;
      return;
    }

    reconciling = true;
    try {
      if (!currentPortInfo) {
        currentPortInfo = readDevToolsActivePort(opts.portFilePath);
      }
      if (!currentPortInfo) return;

      await ensureBrowserWs();

      const eligible = await listEligibleTargets(currentPortInfo.port, {
        engineMode: activeEngineMode,
      });
      const eligibleIds = new Set(eligible.map((t) => t.id));

      for (const targetId of [...sessions.keys()]) {
        if (!eligibleIds.has(targetId)) {
          closeTargetSession(targetId);
        }
      }

      for (const target of eligible) {
        if (sessions.has(target.id)) continue;
        const backoff = retryBackoff.get(target.id);
        if (backoff) {
          if ((target.url || '') !== backoff.url || (target.title || '') !== backoff.title) {
            retryBackoff.delete(target.id);
          } else if (Date.now() < backoff.nextRetryAt) {
            continue;
          }
        }
        await attachTarget(target);
      }
    } finally {
      reconciling = false;
      if (reconcileQueued && !stopped) {
        reconcileQueued = false;
        scheduleReconcile();
      }
    }
  };

  const scheduleReconcile = () => {
    if (stopped) return;
    if (reconcileTimer) clearTimeout(reconcileTimer);
    reconcileTimer = setTimeout(() => {
      reconcileTimer = null;
      reconcileTargets().catch(() => {});
    }, 150);
    if (typeof reconcileTimer.unref === 'function') reconcileTimer.unref();
  };

  // Persist PID file
  writeJsonFileSafe(opts.pidPath, {
    pid: process.pid,
    startedAt: new Date().toISOString(),
    script: process.argv[1] || 'agy-guise',
  });

  const portWatcher = watchDevToolsPort((nextPortInfo) => {
    if (stopped) return;
    currentPortInfo = nextPortInfo;
    retryBackoff.clear();
    closeAllSessions();
    if (nextPortInfo) {
      scheduleReconcile();
    }
  }, opts.portFilePath);

  const configWatcher = watchConfig((nextConfig) => {
    if (stopped) return;
    broadcastConfigUpdate(nextConfig).catch(() => {});
  }, opts.configPath);

  const unsubscribeUpdate = updateManager?.subscribe?.((state) => {
    void pushUpdateStateToAllTargets(state);
  });

  const pollTimer = setInterval(() => {
    reconcileTargets().catch(() => {});
  }, TARGET_POLL_INTERVAL_MS);
  if (typeof pollTimer.unref === 'function') pollTimer.unref();

  let stopPromise = null;
  const stop = async () => {
    if (stopPromise) return stopPromise;
    stopPromise = (async () => {
      stopped = true;
      if (reconcileTimer) clearTimeout(reconcileTimer);
      clearInterval(pollTimer);
      portWatcher.close();
      configWatcher.close();
      closeAdAstraWatcher();
      if (typeof unsubscribeUpdate === 'function') {
        try {
          unsubscribeUpdate();
        } catch {}
      }
      closeAllSessions();
      syncAdAstraRuntimeState(false);

      const existingPid = readJsonFileSafe(opts.pidPath);
      if (!existingPid || existingPid.pid === process.pid) {
        removeFileSafe(opts.pidPath);
      }

      if (opts.handleSignals) {
        process.off('SIGINT', onSignal);
        process.off('SIGTERM', onSignal);
      }
    })();
    return stopPromise;
  };

  const onSignal = () => {
    stop().finally(() => {
      process.exit(0);
    });
  };

  if (opts.handleSignals) {
    process.on('SIGINT', onSignal);
    process.on('SIGTERM', onSignal);
  }

  // Initial reconcile
  await reconcileTargets();
  if (activeEngineMode === 'ad-astra' && !stopped) {
    syncAdAstraRuntimeState(true);
  }

  return {
    stop,
    reconcile: reconcileTargets,
    getState() {
      const port = currentPortInfo?.port ?? null;
      const targets = [...sessions.values()].map((s) => ({
        id: s.target.id,
        title: s.target.title || '',
        url: s.target.url || '',
      }));
      return {
        connected: port !== null && targets.length > 0,
        port,
        targetCount: targets.length,
        targets,
        stopped,
        connectedTargets: [...sessions.keys()],
        ignoredTargets: [...retryBackoff.keys()],
        retryingTargets: [...retryBackoff.entries()].map(([id, info]) => ({
          id,
          status: info.status,
          attempts: info.attempts,
          nextRetryAt: info.nextRetryAt,
        })),
        config: currentConfig,
        engineMode: activeEngineMode,
      };
    },
    async broadcastNow(nextConfig) {
      if (stopped || !nextConfig || typeof nextConfig !== 'object') return;
      await broadcastConfigUpdate(sanitizeConfig(nextConfig));
    },
    async broadcastWallpaperNow(asset) {
      if (stopped) return;
      await broadcastWallpaperAsset(asset ?? null);
    },
    async triggerMascotAction(action) {
      if (stopped) {
        return { ok: false, triggered: 0, reason: 'stopped' };
      }
      const activeSessions = [...sessions.values()].filter((s) => s.client.connected);
      if (activeSessions.length === 0) {
        return {
          ok: false,
          triggered: 0,
          reason: currentPortInfo ? 'no-targets' : 'no-port',
        };
      }

      const actionJson = serializeBootstrapJson(String(action || ''));
      const expression = `typeof window !== 'undefined' && window.__agyGuise && typeof window.__agyGuise.triggerMascotDemo === 'function' ? (window.__agyGuise.triggerMascotDemo(${actionJson}) ? 'ok' : 'ignored') : 'not-mounted'`;

      let triggered = 0;
      let ignored = 0;
      let notMounted = 0;
      let errored = 0;

      await Promise.all(
        activeSessions.map(async (session) => {
          try {
            const evalOutcome = await evaluateWithDeferRetry(
              session.client,
              expression,
              () => stopped,
            );
            if (evalOutcome.status === 'error' || evalOutcome.status === 'aborted') {
              errored += 1;
            } else if (evalOutcome.value === 'ok') {
              triggered += 1;
            } else if (evalOutcome.value === 'ignored') {
              ignored += 1;
            } else {
              notMounted += 1;
            }
          } catch {
            errored += 1;
          }
        }),
      );

      let reason = null;
      if (triggered === 0) {
        if (ignored > 0) reason = 'ignored';
        else if (notMounted > 0) reason = 'not-mounted';
        else if (errored > 0) reason = 'error';
      }

      return {
        ok: triggered > 0,
        triggered,
        reason,
      };
    },
  };
}

export async function toggleDrawer(options = {}) {
  const opts = resolveOptions(options);
  const portInfo = readDevToolsActivePort(opts.portFilePath);
  if (!portInfo) {
    return {
      ok: false,
      reason: 'no-port',
      port: null,
      matched: 0,
      toggled: 0,
      notMounted: 0,
      errors: [],
    };
  }

  const targets = await listEligibleTargets(portInfo.port);
  if (targets.length === 0) {
    return {
      ok: false,
      reason: 'no-targets',
      port: portInfo.port,
      matched: 0,
      toggled: 0,
      notMounted: 0,
      errors: [],
    };
  }

  const expression =
    "typeof window !== 'undefined' && window.__agyGuise && typeof window.__agyGuise.toggleDrawer === 'function' ? (window.__agyGuise.toggleDrawer(), 'toggled') : 'not-mounted'";

  let toggled = 0;
  let notMounted = 0;
  const errors = [];

  for (const target of targets) {
    const client = new CdpClient(target.webSocketDebuggerUrl);
    try {
      await client.connect();
      await client.send('Runtime.enable').catch(() => {});
      const evalOutcome = await evaluateWithDeferRetry(client, expression);
      if (evalOutcome.status === 'error' || evalOutcome.status === 'aborted') {
        errors.push({
          id: target.id,
          title: target.title || '',
          url: target.url || '',
          error: evalOutcome.error || evalOutcome.status,
        });
      } else if (evalOutcome.value === 'toggled') {
        toggled += 1;
      } else {
        notMounted += 1;
      }
    } catch (err) {
      errors.push({
        id: target.id,
        title: target.title || '',
        url: target.url || '',
        error: err?.message || String(err),
      });
    } finally {
      client.close();
    }
  }

  if (toggled === 0) {
    return {
      ok: false,
      reason: notMounted > 0 ? 'not-mounted' : 'error',
      port: portInfo.port,
      matched: targets.length,
      toggled,
      notMounted,
      errors,
    };
  }

  return {
    ok: true,
    port: portInfo.port,
    matched: targets.length,
    toggled,
    notMounted,
    errors,
  };
}
