#!/usr/bin/env node
import {
  CONFIG_ENUMS,
  CONFIG_RANGES,
  DEFAULT_CONFIG,
  getConfigPath,
  normalizeCustomAccent,
  normalizeMascotValue,
  normalizeWallpaperId,
  readConfig,
  resetConfig,
  sanitizeBgPalette,
  writeConfig,
} from '../src/config/store.mjs';
import { getDevToolsActivePortPath, readDevToolsActivePort } from '../src/cdp/discovery.mjs';
import { BUILD_VERSION } from '../src/daemon/builder.mjs';
import { getStatus, removeAll, runOnce, startDaemon, toggleDrawer } from '../src/daemon/index.mjs';
import { installPlugin, uninstallPlugin } from '../src/installer/plugin-manager.mjs';
import { applyReleaseUpdate, checkLatestRelease } from '../src/installer/updater.mjs';

const VALID_KEYS = new Set(Object.keys(DEFAULT_CONFIG));

function printCdpSetupHint(portPath) {
  const targetPath = portPath || getDevToolsActivePortPath();
  console.log(
    `[agy-guise] Hint: Enable Antigravity remote debugging (--remote-debugging-port=9222) so DevToolsActivePort exists at: ${targetPath}`,
  );
  if (process.platform === 'win32') {
    console.log(
      '  Windows: Append --remote-debugging-port=9222 to your Antigravity shortcut Target (or launch Antigravity.exe --remote-debugging-port=9222).',
    );
  } else if (process.platform === 'darwin') {
    console.log('  macOS:   open -a "Antigravity" --args --remote-debugging-port=9222');
  } else {
    console.log(
      '  Linux:   Append --remote-debugging-port=9222 to your .desktop Exec= entry, or run: antigravity --remote-debugging-port=9222',
    );
  }
  console.log('  Verify:  agy-guise status');
}

function printHelp() {
  console.log(`agy-guise — Lightweight Obsidian-inspired skin, pixel mascot & Pulse skinner for AGY

Usage:
  agy-guise [command] [options]

Commands:
  watch                       Start background CDP watcher & hot-reload daemon (default)
  once                        Inject once into currently open eligible AGY targets
  remove                      Teardown injected UI/styles from all eligible AGY targets
  toggle, open, drawer        Open/close the AGY Guise settings drawer in running AGY targets
  status                      Show daemon, CDP port, targets, and current configuration
  set <key> <value>           Update one setting and persist to config.json
  reset                       Reset all settings to defaults
  install-plugin              Install as an AGY Sidecar plugin under ~/.gemini/config/plugins
  uninstall-plugin [--purge-data]
                              Uninstall the AGY Sidecar plugin (optionally purge sidecar_data)
  update [--check] [--force]  Check for or apply the latest AGY Guise release
  help, --help, -h            Show this help message

Settings (${VALID_KEYS.size} flat keys):
  [Appearance / 外观]
  theme           ${CONFIG_ENUMS.theme.join(' | ')} (default: ${DEFAULT_CONFIG.theme})
  accent          ${CONFIG_ENUMS.accent.join(' | ')} (default: ${DEFAULT_CONFIG.accent})
  customAccent    #RGB | #RRGGBB | off | none | clear (default: ${JSON.stringify(DEFAULT_CONFIG.customAccent)})
  corners         ${CONFIG_ENUMS.corners.join(' | ')} (default: ${DEFAULT_CONFIG.corners})
  fontFamily      ${CONFIG_ENUMS.fontFamily.join(' | ')} (default: ${DEFAULT_CONFIG.fontFamily})
  chatFontScale   ${CONFIG_RANGES.chatFontScale.min}..${CONFIG_RANGES.chatFontScale.max} (default: ${DEFAULT_CONFIG.chatFontScale})
  readingWidth    ${CONFIG_ENUMS.readingWidth.join(' | ')} (default: ${DEFAULT_CONFIG.readingWidth})

  [Reading & Surfaces / 阅读材质]
  bubbleStyle     ${CONFIG_ENUMS.bubbleStyle.join(' | ')} (default: ${DEFAULT_CONFIG.bubbleStyle})
  surfaceBlur     ${CONFIG_ENUMS.surfaceBlur.join(' | ')} (default: ${DEFAULT_CONFIG.surfaceBlur})
  prismRim        true | false (default: ${DEFAULT_CONFIG.prismRim})
  streamFeather   true | false (default: ${DEFAULT_CONFIG.streamFeather})
  pulseSkin       true | false (default: ${DEFAULT_CONFIG.pulseSkin})
  pulseCompact    true | false (default: ${DEFAULT_CONFIG.pulseCompact})

  [Aura & Motion / 光影动效]
  bottomAura      true | false (default: ${DEFAULT_CONFIG.bottomAura})
  auraBrightness  ${CONFIG_RANGES.auraBrightness.min}..${CONFIG_RANGES.auraBrightness.max} (default: ${DEFAULT_CONFIG.auraBrightness})
  auraHeight      ${CONFIG_RANGES.auraHeight.min}..${CONFIG_RANGES.auraHeight.max} (default: ${DEFAULT_CONFIG.auraHeight})
  auraTone        ${CONFIG_ENUMS.auraTone.join(' | ')} (default: ${DEFAULT_CONFIG.auraTone})
  auraScope       ${CONFIG_ENUMS.auraScope.join(' | ')} (default: ${DEFAULT_CONFIG.auraScope})
  auraSpeed       ${CONFIG_ENUMS.auraSpeed.join(' | ')} (default: ${DEFAULT_CONFIG.auraSpeed})
  chatRipple      ${CONFIG_ENUMS.chatRipple.join(' | ')} (default: ${DEFAULT_CONFIG.chatRipple})
  rippleStyle     ${CONFIG_ENUMS.rippleStyle.join(' | ')} (default: ${DEFAULT_CONFIG.rippleStyle})
  rippleScope     ${CONFIG_ENUMS.rippleScope.join(' | ')} (default: ${DEFAULT_CONFIG.rippleScope})
  rippleCharset   ${CONFIG_ENUMS.rippleCharset.join(' | ')} (default: ${DEFAULT_CONFIG.rippleCharset})
  rippleDensity   ${CONFIG_ENUMS.rippleDensity.join(' | ')} (default: ${DEFAULT_CONFIG.rippleDensity})
  rippleSpeed     ${CONFIG_ENUMS.rippleSpeed.join(' | ')} (default: ${DEFAULT_CONFIG.rippleSpeed})
  rippleInteractiveOnly true | false (default: ${DEFAULT_CONFIG.rippleInteractiveOnly})
  ripplePointer   true | false (default: ${DEFAULT_CONFIG.ripplePointer})
  reducedMotion   ${CONFIG_ENUMS.reducedMotion.join(' | ')} (default: ${DEFAULT_CONFIG.reducedMotion})

  [Background & Wallpaper / 背景与壁纸]
  bgMode          ${CONFIG_ENUMS.bgMode.join(' | ')} (default: ${DEFAULT_CONFIG.bgMode})
  bgShader        ${CONFIG_ENUMS.bgShader.join(' | ')} (default: ${DEFAULT_CONFIG.bgShader})
  bgShaderSpeed   ${CONFIG_ENUMS.bgShaderSpeed.join(' | ')} (default: ${DEFAULT_CONFIG.bgShaderSpeed})
  bgShaderQuality ${CONFIG_ENUMS.bgShaderQuality.join(' | ')} (default: ${DEFAULT_CONFIG.bgShaderQuality})
  bgWallpaperId   <id> | clear (default: ${JSON.stringify(DEFAULT_CONFIG.bgWallpaperId)})
  bgOpacity       ${CONFIG_RANGES.bgOpacity.min}..${CONFIG_RANGES.bgOpacity.max} (default: ${DEFAULT_CONFIG.bgOpacity})
  bgBlur          ${CONFIG_RANGES.bgBlur.min}..${CONFIG_RANGES.bgBlur.max} (default: ${DEFAULT_CONFIG.bgBlur})
  bgAutoPalette   true | false (default: ${DEFAULT_CONFIG.bgAutoPalette})
  bgTintStrength  ${CONFIG_RANGES.bgTintStrength.min}..${CONFIG_RANGES.bgTintStrength.max} (default: ${DEFAULT_CONFIG.bgTintStrength})
  bgTone          ${CONFIG_ENUMS.bgTone.join(' | ')} (default: ${DEFAULT_CONFIG.bgTone})
  bgPalette       <json> | clear (default: null)

  [Mascot / 桌宠]
  mascot          ${CONFIG_ENUMS.mascot.join(' | ')} | r:<slots>[+m] (default: ${DEFAULT_CONFIG.mascot})
  mascotHabitat   ${CONFIG_ENUMS.mascotHabitat.join(' | ')} (default: ${DEFAULT_CONFIG.mascotHabitat})`);
}

function parseSettingValue(key, rawValue) {
  if (!VALID_KEYS.has(key)) {
    throw new Error(
      `Unknown setting "${key}". Valid keys: ${Array.from(VALID_KEYS).join(', ')}`,
    );
  }

  if (key === 'customAccent') {
    const trimmed = String(rawValue).trim();
    if (trimmed.toLowerCase() === 'clear') return '';
    const normalized = normalizeCustomAccent(trimmed, null);
    if (normalized === null) {
      throw new Error(
        `Invalid value "${rawValue}" for "customAccent". Expected #RGB, #RRGGBB, off, none, clear, or empty string.`,
      );
    }
    return normalized;
  }

  if (key === 'mascot') {
    const normalized = String(rawValue).trim().toLowerCase();
    if (CONFIG_ENUMS.mascot.includes(normalized)) {
      return normalized;
    }
    if (normalized.startsWith('r:')) {
      const custom = normalizeMascotValue(normalized, null);
      if (custom !== null) return custom;
    }
    throw new Error(
      `Invalid value "${rawValue}" for "mascot". Expected one of: ${CONFIG_ENUMS.mascot.join(', ')}, or custom r:<slots>[+m].`,
    );
  }

  if (key === 'bgWallpaperId') {
    const trimmed = String(rawValue).trim();
    if (!trimmed || trimmed.toLowerCase() === 'clear' || trimmed.toLowerCase() === 'none') {
      return '';
    }
    const normalized = normalizeWallpaperId(trimmed, null);
    if (normalized === null) {
      throw new Error(
        `Invalid value "${rawValue}" for "bgWallpaperId". Expected 1-64 ASCII letters/digits/_/- or clear.`,
      );
    }
    return normalized;
  }

  if (key === 'bgPalette') {
    const trimmed = String(rawValue).trim();
    if (!trimmed || ['clear', 'none', 'null'].includes(trimmed.toLowerCase())) {
      return null;
    }
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error(`Invalid JSON "${rawValue}" for "bgPalette". Expected palette JSON object or clear.`);
    }
    const sentinel = Symbol('invalid');
    const normalized = sanitizeBgPalette(parsed, sentinel);
    if (normalized === sentinel) {
      throw new Error(
        `Invalid palette object for "bgPalette". Expected { mode, primary, secondary, surface, c1, c2, c3, c4 }.`,
      );
    }
    return normalized;
  }

  if (key in CONFIG_RANGES) {
    const { min, max } = CONFIG_RANGES[key];
    const str = String(rawValue).trim();
    const num = str === '' ? NaN : Number(str);
    if (!Number.isFinite(num) || !Number.isInteger(num) || num < min || num > max) {
      throw new Error(
        `Invalid integer "${rawValue}" for "${key}". Expected an integer between ${min} and ${max}.`,
      );
    }
    return num;
  }

  if (key in CONFIG_ENUMS) {
    const normalized = String(rawValue).trim().toLowerCase();
    const allowed = CONFIG_ENUMS[key];
    if (!allowed.includes(normalized)) {
      throw new Error(
        `Invalid value "${rawValue}" for "${key}". Expected one of: ${allowed.join(', ')}`,
      );
    }
    return normalized;
  }

  const normalizedBool = String(rawValue).trim().toLowerCase();
  if (['true', '1', 'on', 'yes'].includes(normalizedBool)) return true;
  if (['false', '0', 'off', 'no'].includes(normalizedBool)) return false;
  throw new Error(`Invalid boolean "${rawValue}" for "${key}". Expected true or false.`);
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'watch';

  if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
    printHelp();
    return;
  }

  if (cmd === 'watch') {
    const logger = {
      info: (msg) => console.log(`[agy-guise] ${msg}`),
      warn: (msg, err) =>
        console.warn(`[agy-guise] WARN: ${msg}${err?.message ? ` (${err.message})` : ''}`),
      error: (msg, err) =>
        console.error(`[agy-guise] ERROR: ${msg}${err?.message ? ` (${err.message})` : ''}`),
    };
    const daemon = await startDaemon({ logger });
    const state = daemon.getState();
    console.log(
      `[agy-guise] Daemon watching (port: ${state.port ?? 'waiting'}, targets: ${state.connectedTargets.length}, config: ${getConfigPath()})`,
    );
    return;
  }

  if (cmd === 'once') {
    const res = await runOnce();
    if (!res.ok) {
      console.error('[agy-guise] Antigravity CDP port not found. Make sure AGY is running with remote debugging.');
      printCdpSetupHint(getDevToolsActivePortPath());
      process.exitCode = 1;
      return;
    }
    console.log(
      `[agy-guise] Once complete on port ${res.port} (hash=${res.codeHash}): injected=${res.injected}, skipped=${res.skipped}, failed=${res.failed}, total=${res.total}`,
    );
    if (res.failed > 0 && res.injected === 0) {
      process.exitCode = 1;
    }
    return;
  }

  if (cmd === 'remove') {
    const res = await removeAll();
    if (!res.ok) {
      console.error('[agy-guise] Antigravity CDP port not found.');
      process.exitCode = 1;
      return;
    }
    console.log(
      `[agy-guise] Teardown complete on port ${res.port}: removed=${res.removed}, failed=${res.failed}, total=${res.total}`,
    );
    return;
  }

  if (cmd === 'toggle' || cmd === 'open' || cmd === 'drawer') {
    const res = await toggleDrawer();
    if (res.reason === 'no-port') {
      console.error(
        '[agy-guise] Antigravity CDP port not found. Make sure AGY is running with remote debugging.',
      );
      process.exitCode = 1;
      return;
    }
    if (res.reason === 'no-targets' || res.matched === 0) {
      console.error(`[agy-guise] No eligible running Antigravity CDP pages found on port ${res.port}.`);
      process.exitCode = 1;
      return;
    }
    if (res.toggled > 0) {
      console.log(
        `[agy-guise] Toggled settings drawer on port ${res.port} (toggled=${res.toggled}, notMounted=${res.notMounted}, matched=${res.matched}, errors=${res.errors.length})`,
      );
      return;
    }
    if (res.notMounted > 0 && res.errors.length === 0) {
      console.error(
        `[agy-guise] AGY Guise is not mounted on any eligible page on port ${res.port} (matched=${res.matched}, notMounted=${res.notMounted}). Run "agy-guise once" or "agy-guise watch" first.`,
      );
      process.exitCode = 1;
      return;
    }
    console.error(
      `[agy-guise] Failed to toggle settings drawer on port ${res.port} (matched=${res.matched}, notMounted=${res.notMounted}, errors=${res.errors.length}): ${res.errors.map((e) => e.error).join('; ')}`,
    );
    process.exitCode = 1;
    return;
  }

  if (cmd === 'status') {
    const status = await getStatus();
    console.log(`AGY Guise Status`);
    console.log(`  Config File : ${status.configPath}`);
    console.log(
      `  Daemon      : ${status.daemon.running ? `running (pid ${status.daemon.pid}, since ${status.daemon.startedAt})` : 'stopped'}`,
    );
    console.log(`  CDP Port    : ${status.cdp.port ?? 'not found'} (${status.cdp.portFile})`);
    console.log(
      `  CDP Health  : ${status.cdp.reachable ? `reachable (${status.cdp.browser || 'unknown'})` : 'unreachable'}`,
    );
    console.log(`  Targets     : ${status.cdp.eligibleTargets.length} eligible`);
    for (const target of status.cdp.eligibleTargets) {
      console.log(`    - [${target.id}] ${target.title || '(untitled)'} -> ${target.url}`);
    }
    console.log(`  Settings    : ${JSON.stringify(status.config)}`);
    if (!status.cdp.port) {
      printCdpSetupHint(status.cdp.portFile);
    }
    return;
  }

  if (cmd === 'set') {
    const [, key, rawValue] = args;
    if (!key || rawValue === undefined) {
      throw new Error('Usage: agy-guise set <key> <value>');
    }
    const parsedValue = parseSettingValue(key, rawValue);
    const next = writeConfig({ [key]: parsedValue });
    console.log(`[agy-guise] Updated ${key}=${JSON.stringify(next[key])} (${getConfigPath()})`);
    console.log(JSON.stringify(next, null, 2));
    return;
  }

  if (cmd === 'reset') {
    const next = resetConfig();
    console.log(`[agy-guise] Reset configuration to defaults (${getConfigPath()})`);
    console.log(JSON.stringify(next, null, 2));
    return;
  }

  if (cmd === 'install-plugin') {
    const res = await installPlugin();
    console.log(`[agy-guise] Installed plugin to ${res.targetDir}`);
    console.log(`[agy-guise] Registered in ${res.configFile} (enabled: true)`);
    const portInfo = readDevToolsActivePort();
    if (!portInfo) {
      printCdpSetupHint(getDevToolsActivePortPath());
    }
    return;
  }

  if (cmd === 'uninstall-plugin') {
    const purgeData = args.includes('--purge-data');
    const res = await uninstallPlugin({ purgeData });
    console.log(`[agy-guise] Uninstalled plugin from ${res.targetDir}`);
    console.log(
      `[agy-guise] Updated ${res.configFile} (daemonStopped=${res.daemonStopped}, purgedData=${res.purgedData})`,
    );
    return;
  }

  if (cmd === 'update') {
    const flags = args.slice(1);
    const checkOnly = flags.includes('--check');
    const force = flags.includes('--force');
    const check = await checkLatestRelease({ currentVersion: BUILD_VERSION });
    const current = check.currentVersion || BUILD_VERSION;

    if (checkOnly) {
      console.log(`[agy-guise] Current version: v${current}`);
      console.log(`[agy-guise] Latest version : v${check.latestVersion}`);
      if (check.hasUpdate) {
        console.log(
          `[agy-guise] Update available: v${current} -> v${check.latestVersion}${check.releaseUrl ? ` (${check.releaseUrl})` : ''}`,
        );
      } else {
        console.log('[agy-guise] Update available: no (already up to date)');
      }
      return;
    }

    if (!check.hasUpdate && !force) {
      console.log(`[agy-guise] Already up to date (v${current}).`);
      return;
    }

    console.log(`[agy-guise] Downloading and installing AGY Guise v${check.latestVersion}...`);
    const res = await applyReleaseUpdate({
      targetVersion: check.latestVersion,
      tag: check.tag,
      currentVersion: BUILD_VERSION,
    });
    console.log(
      `[agy-guise] Updated v${res.previousVersion} -> v${res.version} (target: ${res.targetDir})`,
    );
    try {
      await runOnce();
    } catch {}
    return;
  }

  console.error(`[agy-guise] Unknown command: ${cmd}`);
  printHelp();
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(`[agy-guise] ${err?.message || err}`);
  process.exit(1);
});
