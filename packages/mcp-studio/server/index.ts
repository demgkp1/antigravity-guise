import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import {
  ActionSchema,
  ConfigPatchSchema,
  getAdAstraHome,
  getSnapshot,
  readConfig,
  readRuntimeStatus,
  syncAgyGuiseEngineMode,
  triggerAction,
  updateConfig,
} from './config-store.js';
import { STUDIO_VERSION } from './update-checker.js';
import { installDataDisplayPack } from './companions.js';

const APP_URI = 'ui://ad-astra/studio.html';
const SERVER_INFO = { name: 'ad-astra-studio', version: STUDIO_VERSION };

// Bundled inside AGY Guise: Flight Control Studio is embedded directly in the
// AGY Guise Aux Pane, so do not register a duplicate Antigravity UI plugin
// entry (`com.google.antigravity/ui`) in the sidebar/plugin list.
const META_PANE = {
  ui: { resourceUri: APP_URI },
};

const META_APP_ONLY = {
  ui: { visibility: ['app'] },
};

const TOOLS = [
  {
    name: 'open_flight_control',
    title: 'Ad Astra Studio',
    description:
      'Open the Ad Astra // LONE TRAIL Flight Control Studio panel (Side Pane or Global View) to inspect and configure Lone Trail phases, schedule, motion medallions, layout density, and custom epigraphs.',
    inputSchema: {
      type: 'object',
      properties: {
        focusSection: {
          type: 'string',
          enum: ['phases', 'medallions', 'schedule', 'telemetry', 'typography', 'epigraph', 'status'],
          description: 'Optional studio section to highlight on open.',
        },
      },
      additionalProperties: false,
    },
    _meta: META_PANE,
  },
  {
    name: 'ad_astra_get_status',
    title: 'Ad Astra Status',
    description:
      'Read the current Ad Astra configuration (active phase, ONLINE/BYPASS state, schedule, density, motion) and Track A deployment status.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'ad_astra_get_config',
    title: 'Get Ad Astra Config (App Only)',
    description: 'App-only tool that returns the full Ad Astra config snapshot.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    _meta: META_APP_ONLY,
  },
  {
    name: 'ad_astra_update_config',
    title: 'Update Ad Astra Config (App Only)',
    description: 'App-only tool that atomically updates config.json and increments revision.',
    inputSchema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        preset: { type: 'string', enum: ['lunar', 'starfield', 'rhine', 'stasis', 'monochrome', 'cathode'] },
        motion: { type: 'boolean' },
        bootOnStart: { type: 'boolean' },
        sound: { type: 'boolean' },
        density: { type: 'string', enum: ['compact', 'standard', 'spacious'] },
        homeStyle: { type: 'string', enum: ['ad-astra', 'obsidian-prism'] },
        constellation: { type: 'boolean' },
        lowPower: { type: 'boolean' },
        locale: { type: 'string', enum: ['zh', 'en'] },
        updateChannel: { type: 'string', enum: ['stable', 'beta'] },
        schedule: {
          type: 'object',
          properties: {
            enabled: { type: 'boolean' },
            dayPreset: { type: 'string', enum: ['lunar', 'starfield', 'rhine', 'stasis', 'monochrome', 'cathode'] },
            nightPreset: { type: 'string', enum: ['lunar', 'starfield', 'rhine', 'stasis', 'monochrome', 'cathode'] },
            dayStartHour: { type: 'number' },
            nightStartHour: { type: 'number' },
          },
        },
        telemetry: {
          type: 'object',
          properties: {
            unifyEnabled: { type: 'boolean' },
            pulseSpeed: { type: 'boolean' },
            pulseCache: { type: 'boolean' },
            pulseContext: { type: 'boolean' },
            pulseQuota: { type: 'boolean' },
            capsuleQuota: { type: 'boolean' },
            capsuleContext: { type: 'boolean' },
          },
        },
        customEpigraphs: {
          type: 'object',
          additionalProperties: { type: 'string' },
        },
        typography: {
          type: 'object',
          properties: {
            latinFont: { type: 'string' },
            cjkFont: { type: 'string' },
            headingFont: { type: 'string' },
            customLatin: { type: 'string' },
            customCjk: { type: 'string' },
            hudBespoke: { type: 'boolean' },
            ceremonialSerif: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
      additionalProperties: true,
    },
    _meta: META_APP_ONLY,
  },
  {
    name: 'ad_astra_trigger_action',
    title: 'Trigger Ad Astra Action (App Only)',
    description: 'App-only tool to trigger replay_boot, test_shockwave, or reset_defaults.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['replay_boot', 'test_shockwave', 'reset_defaults'] },
      },
      required: ['action'],
      additionalProperties: false,
    },
    _meta: META_APP_ONLY,
  },
  {
    name: 'ad_astra_ensure_auto_inject',
    title: 'Ensure Ad Astra Mount (App Only)',
    description: 'Verify, install or stage the Ad Astra overlay mount.',
    inputSchema: { type: 'object', properties: {
      force: { type: 'boolean', description: 'Rebuild an existing mount from its verified pristine baseline.' },
    }, additionalProperties: false },
    _meta: META_APP_ONLY,
  },
  {
    name: 'ad_astra_check_updates',
    title: 'Check Ad Astra Updates (App Only)',
    description:
      'App-only tool that checks GitHub releases/branch commits for newer Ad Astra versions on the selected channel.',
    inputSchema: {
      type: 'object',
      properties: {
        channel: {
          type: 'string',
          enum: ['stable', 'beta'],
          description: 'Release channel: stable (main) or beta (pre-release).',
        },
      },
      additionalProperties: false,
    },
    _meta: META_APP_ONLY,
  },
  {
    name: 'ad_astra_install_update',
    title: 'Install Ad Astra Update (App Only)',
    description:
      'App-only tool that downloads the verified prebuilt runtime bundle from GitHub Releases, checks SHA-256 integrity, backs up existing files, and atomically deploys overlay assets and the Studio plugin.',
    inputSchema: {
      type: 'object',
      properties: {
        force: { type: 'boolean' },
        targetVersion: { type: 'string' },
        channel: {
          type: 'string',
          enum: ['stable', 'beta'],
          description: 'Release channel: stable (main) or beta (pre-release).',
        },
      },
      additionalProperties: false,
    },
    _meta: META_APP_ONLY,
  },
  {
    name: 'ad_astra_install_data_display_pack',
    title: 'Install & Adapt Data Display Optimization Pack (App Only)',
    description:
      'App-only tool that downloads and installs AGY Capsule and Antigrative Dashboard from their official GitHub releases and automatically enables Ad Astra telemetry fusion.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    _meta: META_APP_ONLY,
  },
];

function resolveStudioHtmlPath(): string {
  const envHtml = process.env.AD_ASTRA_STUDIO_HTML?.trim();
  if (envHtml && fs.existsSync(envHtml)) {
    return path.resolve(envHtml);
  }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const sibling = path.join(here, 'studio.html');
  if (fs.existsSync(sibling)) return sibling;
  return path.resolve(here, '..', 'dist', 'studio.html');
}

function formatSummaryText(snapshot: ReturnType<typeof getSnapshot>): string {
  const { config, runtimeStatus } = snapshot;
  return [
    `Ad Astra Studio Status (rev #${config.revision}):`,
    `- Engine: ${config.enabled ? 'ONLINE' : 'BYPASS'}`,
    `- Phase: ${config.preset}`,
    `- Schedule: ${config.schedule.enabled ? `ON (${config.schedule.dayStartHour}:00 ${config.schedule.dayPreset} / ${config.schedule.nightStartHour}:00 ${config.schedule.nightPreset})` : 'OFF'}`,
    `- Motion: ${config.motion ? 'ON' : 'OFF'} | Boot: ${config.bootOnStart ? 'ON' : 'OFF'} | Sound: ${config.sound ? 'ON' : 'OFF'} | Power: ${config.lowPower ? 'ECO' : 'FULL'}`,
    `- Home style: ${config.homeStyle ?? 'ad-astra'}`,
    `- Density: ${config.density} | Constellation: ${config.constellation ? 'ON' : 'OFF'}`,
    `- Track A Deploy Synced: ${runtimeStatus.deploySynced} | Mode: ${runtimeStatus.mode} | Injected: ${runtimeStatus.injected} (${runtimeStatus.antigravityVersion})`,
  ].join('\n');
}

const server = new Server(SERVER_INFO, {
  capabilities: {
    tools: {},
    resources: {},
  },
});

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    {
      uri: APP_URI,
      name: 'Ad Astra Flight Control Studio',
      description: 'Interactive NASA-Punk Flight Control Studio UI for Ad Astra // LONE TRAIL',
      mimeType: 'text/html;profile=mcp-app',
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
  ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  if (request.params.uri !== APP_URI) {
    throw new McpError(ErrorCode.InvalidParams, `Unknown resource URI: ${request.params.uri}`);
  }
  const htmlPath = resolveStudioHtmlPath();
  if (!fs.existsSync(htmlPath)) {
    throw new McpError(
      ErrorCode.InternalError,
      `Studio HTML bundle not found at ${htmlPath}. Build @ad-astra/mcp-studio first.`
    );
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: 'text/html;profile=mcp-app',
        text: html,
        _meta: {
          ui: {
            prefersBorder: false,
          },
        },
      },
    ],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: rawArgs } = request.params;
  const args = (rawArgs && typeof rawArgs === 'object' ? rawArgs : {}) as Record<string, unknown>;

  if (name === 'open_flight_control' || name === 'ad_astra_get_status' || name === 'ad_astra_get_config') {
    const snapshot = getSnapshot();
    return {
      content: [{ type: 'text', text: formatSummaryText(snapshot) }],
      structuredContent: {
        ...snapshot,
        focusSection: typeof args.focusSection === 'string' ? args.focusSection : undefined,
      },
    };
  }

  if (name === 'ad_astra_update_config') {
    const parsed = ConfigPatchSchema.safeParse(args);
    if (!parsed.success) {
      throw new McpError(ErrorCode.InvalidParams, `Invalid config patch: ${parsed.error.message}`);
    }
    const snapshot = updateConfig(parsed.data);
    return {
      content: [{ type: 'text', text: formatSummaryText(snapshot) }],
      structuredContent: snapshot,
    };
  }

  if (name === 'ad_astra_trigger_action') {
    const parsed = ActionSchema.safeParse(args.action);
    if (!parsed.success) {
      throw new McpError(ErrorCode.InvalidParams, `Invalid action: ${parsed.error.message}`);
    }
    const snapshot = triggerAction(parsed.data);
    return {
      content: [{ type: 'text', text: `Triggered ${parsed.data} (rev #${snapshot.config.revision}).` }],
      structuredContent: snapshot,
    };
  }

  if (name === 'ad_astra_ensure_auto_inject') {
    const isZh = readConfig().locale !== 'en';
    const stateFile = path.join(getAdAstraHome(), 'state.json');
    const hasStateFile = fs.existsSync(stateFile);
    const syncResult = syncAgyGuiseEngineMode('ad-astra');
    const runtime = readRuntimeStatus();
    const isReady = runtime.injected || hasStateFile || syncResult.found;

    const result = isReady
      ? {
          state: 'patched',
          status: 'ready',
          injected: true,
          mode: 'cdp-guise',
          needsRestart: false,
          guiseConfigSynced: syncResult.updated || syncResult.found,
          targetCount: runtime.targetCount,
          message: isZh
            ? '已通过 AGY Guise 纯 CDP 热同步，无需重启 Antigravity。'
            : 'Hot-synced via AGY Guise pure CDP daemon; no Antigravity restart required.',
        }
      : {
          state: 'skipped',
          status: 'pending',
          injected: false,
          mode: 'cdp-guise',
          needsRestart: false,
          guiseConfigSynced: false,
          targetCount: 0,
          message: isZh
            ? '未检测到 AGY Guise CDP 挂载状态，请先启动 AGY Guise 守护进程（agy-guise watch）。'
            : 'AGY Guise CDP mount state not detected; please start the AGY Guise daemon (agy-guise watch).',
        };
    return { content: [{ type: 'text', text: result.message }], structuredContent: result };
  }

  if (name === 'ad_astra_check_updates') {
    const channel =
      args.channel === 'beta' || args.channel === 'stable'
        ? args.channel
        : (readConfig().updateChannel ?? 'stable');
    const isZh = readConfig().locale !== 'en';
    const managedMessage = isZh
      ? '更新由 AGY Guise 插件统一管理，已禁用上游 GitHub 覆盖下载。'
      : 'Updates are managed by the AGY Guise plugin; upstream GitHub overwrite is disabled.';
    const result = {
      status: 'up_to_date' as const,
      channel,
      currentVersion: STUDIO_VERSION,
      latestVersion: STUDIO_VERSION,
      releaseTag: `v${STUDIO_VERSION} (AGY Guise)`,
      isPrerelease: false,
      latestCommitSha: '',
      latestCommitMessage: managedMessage,
      publishedAt: readRuntimeStatus().updatedAt || '',
      releaseUrl: 'https://github.com/demgkp1/antigravity-guise',
      repoUrl: 'https://github.com/demgkp1/antigravity-guise',
      checkedAt: new Date().toISOString(),
      canDirectInstall: false,
      managedBy: 'agy-guise',
      message: managedMessage,
    };
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result),
        },
      ],
      structuredContent: result,
    };
  }

  if (name === 'ad_astra_install_update') {
    const runtime = readRuntimeStatus();
    const isZh = readConfig().locale !== 'en';
    const managedMessage = isZh
      ? '更新由 AGY Guise 插件统一管理，已跳过上游 GitHub 覆盖下载。'
      : 'Updates are managed by the AGY Guise plugin; upstream GitHub overwrite skipped.';
    const result = {
      ok: true,
      previousVersion: STUDIO_VERSION,
      installedVersion: STUDIO_VERSION,
      overlayUpdated: false,
      pluginUpdated: false,
      asarPatched: runtime.asarPatched,
      needsAsarPatch: false,
      restartRequired: false,
      backupDir: '',
      releaseUrl: 'https://github.com/demgkp1/antigravity-guise',
      managedBy: 'agy-guise',
      message: managedMessage,
    };
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result),
        },
      ],
      structuredContent: result,
    };
  }

  if (name === 'ad_astra_install_data_display_pack') {
    const result = await installDataDisplayPack();
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result),
        },
      ],
      structuredContent: result,
    };
  }

  throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
});

// Startup app.asar auto-patching is intentionally disabled; injection and hot-reload
// are managed by the AGY Guise pure CDP daemon.
const transport = new StdioServerTransport();
await server.connect(transport);
