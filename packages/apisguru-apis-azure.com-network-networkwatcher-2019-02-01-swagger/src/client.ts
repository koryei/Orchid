/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher REST API
 * (Microsoft.Network/networkWatchers, api-version 2019-02-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

export interface JsonObject {
  [key: string]: JsonValue;
}

export interface RetryOptions {
  /** Number of retries after the first attempt. Defaults to 2. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. Defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds. Defaults to 30000. */
  timeoutMs?: number;
  /** Upper bound applied to a server supplied Retry-After header. Defaults to 5000. */
  maxRetryAfterMs?: number;
}

export interface ClientOptions extends RetryOptions {
  /** API origin, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Custom fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers sent with every request. */
  headers?: Record<string, string>;
  /** Overrides the api-version query parameter. Defaults to 2019-02-01. */
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface NetworkWatcherScope extends ResourceGroupScope {
  networkWatcherName: string;
}

export interface ConnectionMonitorScope extends NetworkWatcherScope {
  connectionMonitorName: string;
}

export interface PacketCaptureScope extends NetworkWatcherScope {
  packetCaptureName: string;
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface NetworkWatcherProperties {
  provisioningState?: string;
}

export interface NetworkWatcher {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: NetworkWatcherProperties;
}

export interface NetworkWatcherListResult {
  value?: NetworkWatcher[];
}

export interface ConnectionMonitorEndpoint {
  address?: string;
  port?: number;
  resourceId?: string;
}

export interface ConnectionMonitorSource {
  port?: number;
  resourceId?: string;
}

export interface ConnectionMonitorParameters {
  autoStart?: boolean;
  destination?: ConnectionMonitorEndpoint;
  monitoringIntervalInSeconds?: number;
  source?: ConnectionMonitorSource;
}

export interface ConnectionMonitor {
  location?: string;
  tags?: Record<string, string>;
  properties: ConnectionMonitorParameters;
}

export interface ConnectionMonitorResultProperties extends ConnectionMonitorParameters {
  monitoringStatus?: string;
  provisioningState?: string;
  startTime?: string;
}

export interface ConnectionMonitorResult {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: ConnectionMonitorResultProperties;
}

export interface ConnectionMonitorListResult {
  value?: ConnectionMonitorResult[];
}

export interface ConnectionMonitorQueryResult {
  sourceStatus?: string;
  states?: JsonObject[];
}

export interface PacketCaptureFilter {
  localIPAddress?: string;
  localPort?: string;
  protocol?: string;
  remoteIPAddress?: string;
  remotePort?: string;
}

export interface PacketCaptureStorageLocation {
  filePath?: string;
  storageId?: string;
  storagePath?: string;
}

export interface PacketCaptureParameters {
  bytesToCapturePerPacket?: number;
  filters?: PacketCaptureFilter[];
  storageLocation: PacketCaptureStorageLocation;
  target: string;
  timeLimitInSeconds?: number;
  totalBytesPerSession?: number;
}

export interface PacketCapture {
  properties: PacketCaptureParameters;
}

export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  provisioningState?: string;
}

export interface PacketCaptureResult {
  id?: string;
  name?: string;
  etag?: string;
  properties?: PacketCaptureResultProperties;
}

export interface PacketCaptureListResult {
  value?: PacketCaptureResult[];
}

export interface PacketCaptureQueryStatusResult {
  captureStartTime?: string;
  id?: string;
  name?: string;
  packetCaptureError?: string[];
  packetCaptureStatus?: string;
  stopReason?: string;
}

export interface FlowLogProperties {
  enabled: boolean;
  storageId: string;
  format?: JsonObject;
  retentionPolicy?: JsonObject;
}

export interface FlowLogInformation {
  targetResourceId: string;
  properties?: FlowLogProperties;
  flowAnalyticsConfiguration?: JsonObject;
}

export interface ConnectivityInformation {
  avgLatencyInMs?: number;
  connectionStatus?: string;
  hops?: JsonObject[];
  maxLatencyInMs?: number;
  minLatencyInMs?: number;
  probesFailed?: number;
  probesSent?: number;
}

export interface VerificationIPFlowResult {
  access?: string;
  ruleName?: string;
}

export interface NextHopResult {
  nextHopIpAddress?: string;
  nextHopType?: string;
  routeTableId?: string;
}

export interface TroubleshootingResult {
  code?: string;
  endTime?: string;
  results?: JsonObject[];
  startTime?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const WATCHER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CONNECTION_MONITOR_PATH = `${WATCHER_PATH}/connectionMonitors/{connectionMonitorName}`;
const PACKET_CAPTURE_PATH = `${WATCHER_PATH}/packetCaptures/{packetCaptureName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_List",
  },
  { method: "DELETE", path: WATCHER_PATH, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER_PATH, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER_PATH, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER_PATH, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER_PATH}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHER_PATH}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHER_PATH}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: `${WATCHER_PATH}/connectionMonitors`, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: `${CONNECTION_MONITOR_PATH}/query`, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: `${CONNECTION_MONITOR_PATH}/start`, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: `${CONNECTION_MONITOR_PATH}/stop`, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: `${WATCHER_PATH}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER_PATH}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHER_PATH}/networkConfigurationDiagnostic`, operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic" },
  { method: "POST", path: `${WATCHER_PATH}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: `${WATCHER_PATH}/packetCaptures`, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: PACKET_CAPTURE_PATH, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: PACKET_CAPTURE_PATH, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: PACKET_CAPTURE_PATH, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${PACKET_CAPTURE_PATH}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${PACKET_CAPTURE_PATH}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHER_PATH}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${WATCHER_PATH}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${WATCHER_PATH}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHER_PATH}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHER_PATH}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";

/** Rejects traversal, CRLF and encoded-dot path segments before building a request URL. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes every `{param}` placeholder of an OpenAPI path template. */
export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface SdkRequest {
  pathParams: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

export class NetworkWatcherClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiVersion: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly maxRetryAfterMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 5_000;
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async call<T>(method: string, pathTemplate: string, request: SdkRequest): Promise<T> {
    const path = buildPath(pathTemplate, request.pathParams);
    const url = this.buildUrl(path);
    const payload = request.body === undefined ? undefined : JSON.stringify(request.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      request.signal?.addEventListener("abort", forwardAbort);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 408 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0
              ? Math.min(retryAfter * 1000, this.maxRetryAfterMs)
              : this.baseDelayMs * 2 ** attempt;
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * 2 ** attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        request.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw lastError;
  }

  /** GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers */
  async listAllNetworkWatchers(params: SubscriptionScope): Promise<NetworkWatcherListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.call<NetworkWatcherListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      { pathParams: { subscriptionId } }
    );
  }

  /** GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers */
  async listNetworkWatchers(params: ResourceGroupScope): Promise<NetworkWatcherListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.call<NetworkWatcherListResult | undefined>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      { pathParams: { subscriptionId, resourceGroupName } }
    );
  }

  /** DELETE .../networkWatchers/{networkWatcherName} */
  async deleteNetworkWatcher(params: NetworkWatcherScope): Promise<void> {
    const scope = this.watcherPathParams(params);
    await this.call<undefined>("DELETE", WATCHER_PATH, { pathParams: scope });
  }

  /** GET .../networkWatchers/{networkWatcherName} */
  async getNetworkWatcher(params: NetworkWatcherScope): Promise<NetworkWatcher | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<NetworkWatcher | undefined>("GET", WATCHER_PATH, { pathParams: scope });
  }

  /** PATCH .../networkWatchers/{networkWatcherName} */
  async updateNetworkWatcherTags(
    params: NetworkWatcherScope & { body: TagsObject }
  ): Promise<NetworkWatcher | undefined> {
    const scope = this.watcherPathParams(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<NetworkWatcher | undefined>("PATCH", WATCHER_PATH, {
      pathParams: scope,
      body: params.body,
    });
  }

  /** PUT .../networkWatchers/{networkWatcherName} */
  async createOrUpdateNetworkWatcher(
    params: NetworkWatcherScope & { body: NetworkWatcher }
  ): Promise<NetworkWatcher | undefined> {
    const scope = this.watcherPathParams(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<NetworkWatcher | undefined>("PUT", WATCHER_PATH, {
      pathParams: scope,
      body: params.body,
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/availableProvidersList */
  async listAvailableProviders(params: NetworkWatcherScope & { body: JsonObject }): Promise<JsonObject | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<JsonObject | undefined>("POST", `${WATCHER_PATH}/availableProvidersList`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport */
  async getAzureReachabilityReport(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<JsonObject | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<JsonObject | undefined>("POST", `${WATCHER_PATH}/azureReachabilityReport`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/configureFlowLog */
  async setFlowLogConfiguration(
    params: NetworkWatcherScope & { body: FlowLogInformation }
  ): Promise<FlowLogInformation | undefined> {
    const scope = this.watcherPathParams(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<FlowLogInformation | undefined>("POST", `${WATCHER_PATH}/configureFlowLog`, {
      pathParams: scope,
      body: params.body,
    });
  }

  /** GET .../networkWatchers/{networkWatcherName}/connectionMonitors */
  async listConnectionMonitors(params: NetworkWatcherScope): Promise<ConnectionMonitorListResult | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<ConnectionMonitorListResult | undefined>("GET", `${WATCHER_PATH}/connectionMonitors`, {
      pathParams: scope,
    });
  }

  /** DELETE .../connectionMonitors/{connectionMonitorName} */
  async deleteConnectionMonitor(params: ConnectionMonitorScope): Promise<void> {
    const scope = this.connectionMonitorPathParams(params);
    await this.call<undefined>("DELETE", CONNECTION_MONITOR_PATH, { pathParams: scope });
  }

  /** GET .../connectionMonitors/{connectionMonitorName} */
  async getConnectionMonitor(params: ConnectionMonitorScope): Promise<ConnectionMonitorResult | undefined> {
    const scope = this.connectionMonitorPathParams(params);
    return this.call<ConnectionMonitorResult | undefined>("GET", CONNECTION_MONITOR_PATH, {
      pathParams: scope,
    });
  }

  /** PUT .../connectionMonitors/{connectionMonitorName} */
  async createOrUpdateConnectionMonitor(
    params: ConnectionMonitorScope & { body: ConnectionMonitor }
  ): Promise<ConnectionMonitorResult | undefined> {
    const scope = this.connectionMonitorPathParams(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<ConnectionMonitorResult | undefined>("PUT", CONNECTION_MONITOR_PATH, {
      pathParams: scope,
      body: params.body,
    });
  }

  /** POST .../connectionMonitors/{connectionMonitorName}/query */
  async queryConnectionMonitor(params: ConnectionMonitorScope): Promise<ConnectionMonitorQueryResult | undefined> {
    const scope = this.connectionMonitorPathParams(params);
    return this.call<ConnectionMonitorQueryResult | undefined>("POST", `${CONNECTION_MONITOR_PATH}/query`, {
      pathParams: scope,
    });
  }

  /** POST .../connectionMonitors/{connectionMonitorName}/start */
  async startConnectionMonitor(params: ConnectionMonitorScope): Promise<void> {
    const scope = this.connectionMonitorPathParams(params);
    await this.call<undefined>("POST", `${CONNECTION_MONITOR_PATH}/start`, { pathParams: scope });
  }

  /** POST .../connectionMonitors/{connectionMonitorName}/stop */
  async stopConnectionMonitor(params: ConnectionMonitorScope): Promise<void> {
    const scope = this.connectionMonitorPathParams(params);
    await this.call<undefined>("POST", `${CONNECTION_MONITOR_PATH}/stop`, { pathParams: scope });
  }

  /** POST .../networkWatchers/{networkWatcherName}/connectivityCheck */
  async checkConnectivity(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<ConnectivityInformation | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<ConnectivityInformation | undefined>("POST", `${WATCHER_PATH}/connectivityCheck`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/ipFlowVerify */
  async verifyIpFlow(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<VerificationIPFlowResult | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<VerificationIPFlowResult | undefined>("POST", `${WATCHER_PATH}/ipFlowVerify`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic */
  async getNetworkConfigurationDiagnostic(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<JsonObject | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<JsonObject | undefined>("POST", `${WATCHER_PATH}/networkConfigurationDiagnostic`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/nextHop */
  async getNextHop(params: NetworkWatcherScope & { body: JsonObject }): Promise<NextHopResult | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<NextHopResult | undefined>("POST", `${WATCHER_PATH}/nextHop`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** GET .../networkWatchers/{networkWatcherName}/packetCaptures */
  async listPacketCaptures(params: NetworkWatcherScope): Promise<PacketCaptureListResult | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<PacketCaptureListResult | undefined>("GET", `${WATCHER_PATH}/packetCaptures`, {
      pathParams: scope,
    });
  }

  /** DELETE .../packetCaptures/{packetCaptureName} */
  async deletePacketCapture(params: PacketCaptureScope): Promise<void> {
    const scope = this.packetCapturePathParams(params);
    await this.call<undefined>("DELETE", PACKET_CAPTURE_PATH, { pathParams: scope });
  }

  /** GET .../packetCaptures/{packetCaptureName} */
  async getPacketCapture(params: PacketCaptureScope): Promise<PacketCaptureResult | undefined> {
    const scope = this.packetCapturePathParams(params);
    return this.call<PacketCaptureResult | undefined>("GET", PACKET_CAPTURE_PATH, { pathParams: scope });
  }

  /** PUT .../packetCaptures/{packetCaptureName} */
  async createPacketCapture(
    params: PacketCaptureScope & { body: PacketCapture }
  ): Promise<PacketCaptureResult | undefined> {
    const scope = this.packetCapturePathParams(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<PacketCaptureResult | undefined>("PUT", PACKET_CAPTURE_PATH, {
      pathParams: scope,
      body: params.body,
    });
  }

  /** POST .../packetCaptures/{packetCaptureName}/queryStatus */
  async getPacketCaptureStatus(params: PacketCaptureScope): Promise<PacketCaptureQueryStatusResult | undefined> {
    const scope = this.packetCapturePathParams(params);
    return this.call<PacketCaptureQueryStatusResult | undefined>("POST", `${PACKET_CAPTURE_PATH}/queryStatus`, {
      pathParams: scope,
    });
  }

  /** POST .../packetCaptures/{packetCaptureName}/stop */
  async stopPacketCapture(params: PacketCaptureScope): Promise<void> {
    const scope = this.packetCapturePathParams(params);
    await this.call<undefined>("POST", `${PACKET_CAPTURE_PATH}/stop`, { pathParams: scope });
  }

  /** POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus */
  async getFlowLogStatus(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<FlowLogInformation | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<FlowLogInformation | undefined>("POST", `${WATCHER_PATH}/queryFlowLogStatus`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult */
  async getTroubleshootingResult(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<TroubleshootingResult | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<TroubleshootingResult | undefined>("POST", `${WATCHER_PATH}/queryTroubleshootResult`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/securityGroupView */
  async getVmSecurityRules(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<JsonObject | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<JsonObject | undefined>("POST", `${WATCHER_PATH}/securityGroupView`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/topology */
  async getTopology(params: NetworkWatcherScope & { body: JsonObject }): Promise<JsonObject | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<JsonObject | undefined>("POST", `${WATCHER_PATH}/topology`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  /** POST .../networkWatchers/{networkWatcherName}/troubleshoot */
  async getTroubleshooting(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<TroubleshootingResult | undefined> {
    const scope = this.watcherPathParams(params);
    return this.call<TroubleshootingResult | undefined>("POST", `${WATCHER_PATH}/troubleshoot`, {
      pathParams: scope,
      body: this.requireBody(params.body),
    });
  }

  private watcherPathParams(params: NetworkWatcherScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      networkWatcherName: requireValue("networkWatcherName", params.networkWatcherName),
    };
  }

  private connectionMonitorPathParams(params: ConnectionMonitorScope): Record<string, string> {
    return {
      ...this.watcherPathParams(params),
      connectionMonitorName: requireValue("connectionMonitorName", params.connectionMonitorName),
    };
  }

  private packetCapturePathParams(params: PacketCaptureScope): Record<string, string> {
    return {
      ...this.watcherPathParams(params),
      packetCaptureName: requireValue("packetCaptureName", params.packetCaptureName),
    };
  }

  private requireBody(body: JsonObject): JsonObject {
    if (body === undefined || body === null) {
      throw new Error("body is required");
    }
    return body;
  }
}

export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
