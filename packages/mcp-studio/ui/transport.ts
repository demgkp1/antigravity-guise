import {
  App as McpApp,
  type McpUiHostCapabilities,
  type McpUiHostContext,
  type McpUiHostContextChangedNotification,
  type McpUiMessageRequest,
  type McpUiOpenLinkRequest,
  type McpUiToolInputNotification,
  type McpUiToolResultNotification,
} from '@modelcontextprotocol/ext-apps';

export type TransportMode = 'mcp' | 'sidecar';

export interface TransportAppInfo {
  name: string;
  version: string;
}

export interface TransportToolCallParams {
  name: string;
  arguments?: Record<string, unknown>;
}

export interface TransportCallOptions {
  timeout?: number;
}

export interface TransportContentItem {
  type?: string;
  text?: string;
  [key: string]: unknown;
}

export interface TransportToolResult {
  structuredContent?: Record<string, unknown>;
  content?: TransportContentItem[];
  isError?: boolean;
  [key: string]: unknown;
}

export interface TransportOpenLinkResult {
  isError?: boolean;
  fallback?: 'clipboard';
  [key: string]: unknown;
}

export interface TransportSendMessageResult {
  isError?: boolean;
  [key: string]: unknown;
}

export type ToolInputParams = McpUiToolInputNotification['params'];
export type ToolResultParams = {
  structuredContent?: Record<string, unknown>;
  content?: TransportContentItem[];
  isError?: boolean;
};
export type HostContextChangedParams = McpUiHostContextChangedNotification['params'];

export interface FlightControlTransport {
  readonly mode: TransportMode;
  readonly canMessage: boolean;
  ontoolinput: ((params: ToolInputParams) => void) | undefined;
  ontoolresult: ((result: ToolResultParams) => void) | undefined;
  onhostcontextchanged: ((ctx: HostContextChangedParams) => void) | undefined;
  connect(): Promise<void>;
  dispose(): void;
  getHostContext(): McpUiHostContext | undefined;
  getHostCapabilities(): McpUiHostCapabilities | undefined;
  callServerTool(
    params: TransportToolCallParams,
    options?: TransportCallOptions
  ): Promise<TransportToolResult>;
  openLink(params: McpUiOpenLinkRequest['params']): Promise<TransportOpenLinkResult>;
  sendMessage(params: McpUiMessageRequest['params']): Promise<TransportSendMessageResult>;
}

export type SidecarFetchFn = (url: string, options?: RequestInit) => Promise<Response>;

interface SidecarEndpointSpec {
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  hasBody: boolean;
}

const SIDECAR_TOOL_ENDPOINTS: Record<string, SidecarEndpointSpec> = {
  ad_astra_get_config: { method: 'GET', path: '/api/ad-astra/snapshot', hasBody: false },
  ad_astra_update_config: { method: 'PATCH', path: '/api/ad-astra/config', hasBody: true },
  ad_astra_trigger_action: { method: 'POST', path: '/api/ad-astra/action', hasBody: true },
  ad_astra_ensure_auto_inject: { method: 'POST', path: '/api/ad-astra/ensure-mount', hasBody: true },
  ad_astra_install_data_display_pack: { method: 'POST', path: '/api/ad-astra/data-pack', hasBody: true },
  ad_astra_check_updates: { method: 'POST', path: '/api/ad-astra/updates/check', hasBody: true },
  ad_astra_install_update: { method: 'POST', path: '/api/ad-astra/updates/install', hasBody: true },
};

const SIDECAR_POLL_INTERVAL_MS = 15_000;
const SIDECAR_SYNC_MIN_GAP_MS = 2_000;
const INITIAL_SNAPSHOT_TTL_MS = 2_000;

function getParentApiFetch(): SidecarFetchFn | null {
  if (typeof window === 'undefined') return null;
  try {
    const parentWin = window.parent as unknown as Record<string, unknown> | null;
    const fn = parentWin?.__AGY_GUISE_API_FETCH__;
    if (typeof fn === 'function') {
      return fn as SidecarFetchFn;
    }
  } catch {
    // Cross-origin parent window access blocked
  }
  return null;
}

function getSidecarToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    const parentWin = window.parent as unknown as Record<string, unknown> | null;
    const parentToken = parentWin?.__AGY_SIDECAR_TOKEN__;
    if (typeof parentToken === 'string' && parentToken.trim()) {
      return parentToken.trim();
    }
  } catch {
    // Cross-origin parent window access blocked
  }
  const ownToken = (window as unknown as Record<string, unknown>).__AGY_SIDECAR_TOKEN__;
  return typeof ownToken === 'string' && ownToken.trim() ? ownToken.trim() : '';
}

export async function sidecarFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const parentFetch = getParentApiFetch();
  if (parentFetch) {
    return parentFetch(url, options);
  }

  const headers: Record<string, string> = {};
  if (options.headers) {
    if (options.headers instanceof Headers) {
      options.headers.forEach((value, key) => {
        headers[key] = value;
      });
    } else if (Array.isArray(options.headers)) {
      for (const [key, value] of options.headers) {
        headers[key] = value;
      }
    } else {
      Object.assign(headers, options.headers);
    }
  }

  const token = getSidecarToken();
  if (token && !('X-Sidecar-Token' in headers) && !('x-sidecar-token' in headers)) {
    headers['X-Sidecar-Token'] = token;
  }

  return fetch(url, {
    ...options,
    headers,
  });
}

function computeSnapshotSignature(structuredContent: Record<string, unknown> | undefined): string {
  if (!structuredContent) return '';
  const cfg = structuredContent.config as Record<string, unknown> | undefined;
  const rt = structuredContent.runtimeStatus as Record<string, unknown> | undefined;
  return JSON.stringify({
    revision: cfg?.revision ?? null,
    updatedAt: cfg?.updatedAt ?? null,
    enabled: cfg?.enabled ?? null,
    preset: cfg?.preset ?? null,
    locale: cfg?.locale ?? null,
    rtUpdatedAt: rt?.updatedAt ?? null,
    mode: rt?.mode ?? null,
    asarPatched: rt?.asarPatched ?? null,
    autoInjectState: rt?.autoInjectState ?? null,
  });
}

function extractResultErrorText(result: TransportToolResult): string {
  if (!Array.isArray(result.content)) return '';
  return result.content
    .map((item) => (item && typeof item.text === 'string' ? item.text : ''))
    .filter(Boolean)
    .join(' ')
    .trim();
}

async function parseResponsePayload(res: Response): Promise<{
  ok: boolean;
  status: number;
  data: unknown;
  errorText: string;
}> {
  const status = typeof res.status === 'number' ? res.status : 200;
  const ok = Boolean(res.ok);
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    rawText = '';
  }

  let data: unknown = null;
  if (rawText.trim()) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
  }

  if (!ok) {
    const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
    const errorText =
      (typeof obj?.error === 'string' && obj.error.trim()) ||
      (typeof obj?.message === 'string' && obj.message.trim()) ||
      rawText.trim() ||
      `HTTP ${status}`;
    return { ok: false, status, data, errorText };
  }

  return { ok: true, status, data, errorText: '' };
}

export class McpAppTransport implements FlightControlTransport {
  readonly mode: TransportMode = 'mcp';
  private readonly app: McpApp;
  private _ontoolinput: ((params: ToolInputParams) => void) | undefined;
  private _ontoolresult: ((result: ToolResultParams) => void) | undefined;
  private _onhostcontextchanged: ((ctx: HostContextChangedParams) => void) | undefined;

  constructor(appInfo: TransportAppInfo) {
    this.app = new McpApp(appInfo, {});
  }

  get canMessage(): boolean {
    return Boolean(this.app.getHostCapabilities()?.message);
  }

  get ontoolinput(): ((params: ToolInputParams) => void) | undefined {
    return this._ontoolinput;
  }

  set ontoolinput(callback: ((params: ToolInputParams) => void) | undefined) {
    this._ontoolinput = callback;
    this.app.ontoolinput = callback;
  }

  get ontoolresult(): ((result: ToolResultParams) => void) | undefined {
    return this._ontoolresult;
  }

  set ontoolresult(callback: ((result: ToolResultParams) => void) | undefined) {
    this._ontoolresult = callback;
    this.app.ontoolresult = callback
      ? (params: McpUiToolResultNotification['params']) => {
          callback(params as ToolResultParams);
        }
      : undefined;
  }

  get onhostcontextchanged(): ((ctx: HostContextChangedParams) => void) | undefined {
    return this._onhostcontextchanged;
  }

  set onhostcontextchanged(callback: ((ctx: HostContextChangedParams) => void) | undefined) {
    this._onhostcontextchanged = callback;
    this.app.onhostcontextchanged = callback;
  }

  async connect(): Promise<void> {
    await this.app.connect();
  }

  dispose(): void {
    this.app.ontoolinput = undefined;
    this.app.ontoolresult = undefined;
    this.app.onhostcontextchanged = undefined;
  }

  getHostContext(): McpUiHostContext | undefined {
    return this.app.getHostContext();
  }

  getHostCapabilities(): McpUiHostCapabilities | undefined {
    return this.app.getHostCapabilities();
  }

  async callServerTool(
    params: TransportToolCallParams,
    options?: TransportCallOptions
  ): Promise<TransportToolResult> {
    const res = await this.app.callServerTool(
      {
        name: params.name,
        arguments: params.arguments ?? {},
      },
      options
    );
    return res as unknown as TransportToolResult;
  }

  async openLink(params: McpUiOpenLinkRequest['params']): Promise<TransportOpenLinkResult> {
    const res = await this.app.openLink(params);
    return res as TransportOpenLinkResult;
  }

  async sendMessage(params: McpUiMessageRequest['params']): Promise<TransportSendMessageResult> {
    const res = await this.app.sendMessage(params);
    return res as TransportSendMessageResult;
  }
}

export class SidecarHttpTransport implements FlightControlTransport {
  readonly mode: TransportMode = 'sidecar';
  readonly canMessage = false;

  ontoolinput: ((params: ToolInputParams) => void) | undefined;
  ontoolresult: ((result: ToolResultParams) => void) | undefined;
  onhostcontextchanged: ((ctx: HostContextChangedParams) => void) | undefined;

  private disposed = false;
  private syncInFlight = false;
  private lastSyncAt = 0;
  private lastSnapshotSig = '';
  private pollTimer: number | null = null;
  private initialSnapshot: { result: TransportToolResult; fetchedAt: number } | null = null;

  private readonly handleWindowFocus = (): void => {
    void this.syncSnapshotInBackground();
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void this.syncSnapshotInBackground();
    }
  };

  async connect(): Promise<void> {
    this.disposed = false;
    const initial = await this.executeToolRequest('ad_astra_get_config', {});
    if (initial.isError || !initial.structuredContent) {
      throw new Error(extractResultErrorText(initial) || 'Sidecar snapshot unavailable');
    }

    const now = Date.now();
    this.lastSyncAt = now;
    this.lastSnapshotSig = computeSnapshotSignature(initial.structuredContent);
    this.initialSnapshot = { result: initial, fetchedAt: now };

    this.ontoolresult?.(initial);
    this.startSyncListeners();
  }

  dispose(): void {
    this.disposed = true;
    this.initialSnapshot = null;
    if (this.pollTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', this.handleWindowFocus);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  getHostContext(): McpUiHostContext | undefined {
    return undefined;
  }

  getHostCapabilities(): McpUiHostCapabilities | undefined {
    return undefined;
  }

  async callServerTool(
    params: TransportToolCallParams,
    options?: TransportCallOptions
  ): Promise<TransportToolResult> {
    if (
      params.name === 'ad_astra_get_config' &&
      this.initialSnapshot &&
      Date.now() - this.initialSnapshot.fetchedAt <= INITIAL_SNAPSHOT_TTL_MS
    ) {
      const cached = this.initialSnapshot.result;
      this.initialSnapshot = null;
      return cached;
    }

    const result = await this.executeToolRequest(params.name, params.arguments, options);
    if (!result.isError && result.structuredContent) {
      if (
        params.name === 'ad_astra_get_config' ||
        params.name === 'ad_astra_update_config' ||
        params.name === 'ad_astra_trigger_action'
      ) {
        this.lastSnapshotSig = computeSnapshotSignature(result.structuredContent);
        this.lastSyncAt = Date.now();
      } else if (
        params.name === 'ad_astra_install_data_display_pack' &&
        result.structuredContent.snapshot &&
        typeof result.structuredContent.snapshot === 'object'
      ) {
        this.lastSnapshotSig = computeSnapshotSignature(
          result.structuredContent.snapshot as Record<string, unknown>
        );
        this.lastSyncAt = Date.now();
      }
    }
    return result;
  }

  async openLink(params: McpUiOpenLinkRequest['params']): Promise<TransportOpenLinkResult> {
    const url = params.url;
    try {
      const popup = window.open(url, '_blank', 'noopener,noreferrer');
      if (popup) {
        return { isError: false };
      }
    } catch {
      // Popup blocked in restricted webview
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        return { isError: false, fallback: 'clipboard' };
      }
    } catch {
      // Clipboard unavailable
    }
    return { isError: true };
  }

  async sendMessage(_params: McpUiMessageRequest['params']): Promise<TransportSendMessageResult> {
    return { isError: true };
  }

  private startSyncListeners(): void {
    if (typeof window === 'undefined' || this.disposed) return;
    window.addEventListener('focus', this.handleWindowFocus);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
    }
    this.pollTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void this.syncSnapshotInBackground();
    }, SIDECAR_POLL_INTERVAL_MS);
  }

  private async syncSnapshotInBackground(): Promise<void> {
    if (this.disposed || this.syncInFlight) return;
    const now = Date.now();
    if (now - this.lastSyncAt < SIDECAR_SYNC_MIN_GAP_MS) return;

    this.syncInFlight = true;
    try {
      const res = await this.executeToolRequest('ad_astra_get_config', {});
      this.lastSyncAt = Date.now();
      if (this.disposed || res.isError || !res.structuredContent) return;
      const sig = computeSnapshotSignature(res.structuredContent);
      if (sig && sig !== this.lastSnapshotSig) {
        this.lastSnapshotSig = sig;
        this.ontoolresult?.(res);
      }
    } catch {
      // Silent background sync retry on next interval or focus event
    } finally {
      this.syncInFlight = false;
    }
  }

  private async executeToolRequest(
    name: string,
    args?: Record<string, unknown>,
    options?: TransportCallOptions
  ): Promise<TransportToolResult> {
    const spec = SIDECAR_TOOL_ENDPOINTS[name];
    if (!spec) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Unsupported sidecar tool: ${name}` }],
      };
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timeoutId: number | null = null;
    if (controller && typeof options?.timeout === 'number' && options.timeout > 0) {
      timeoutId = window.setTimeout(() => controller.abort(), options.timeout);
    }

    try {
      const init: RequestInit = {
        method: spec.method,
        ...(controller ? { signal: controller.signal } : {}),
      };
      if (spec.hasBody) {
        init.headers = { 'Content-Type': 'application/json' };
        init.body = JSON.stringify(args ?? {});
      }

      const response = await sidecarFetch(spec.path, init);
      const parsed = await parseResponsePayload(response);
      if (!parsed.ok) {
        return {
          isError: true,
          content: [{ type: 'text', text: parsed.errorText }],
        };
      }

      if (parsed.data && typeof parsed.data === 'object') {
        const record = parsed.data as Record<string, unknown>;
        if (
          'structuredContent' in record &&
          record.structuredContent &&
          typeof record.structuredContent === 'object'
        ) {
          return {
            structuredContent: record.structuredContent as Record<string, unknown>,
            content: Array.isArray(record.content)
              ? (record.content as TransportContentItem[])
              : [],
            isError: Boolean(record.isError),
          };
        }
        return {
          structuredContent: record,
          content: [],
          isError: false,
        };
      }

      return {
        isError: true,
        content: [{ type: 'text', text: `Empty response from ${spec.path}` }],
      };
    } finally {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    }
  }
}

export function isSidecarTransportMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('transport') === 'sidecar';
  } catch {
    return false;
  }
}

export function createMcpTransport(
  appInfo: TransportAppInfo = { name: 'Ad Astra Studio', version: '1.3.2' }
): FlightControlTransport {
  return new McpAppTransport(appInfo);
}

export function createSidecarTransport(): FlightControlTransport {
  return new SidecarHttpTransport();
}

export function createFlightControlTransport(
  appInfo: TransportAppInfo = { name: 'Ad Astra Studio', version: '1.3.2' }
): FlightControlTransport {
  if (isSidecarTransportMode()) {
    return createSidecarTransport();
  }
  return createMcpTransport(appInfo);
}
