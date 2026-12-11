/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher REST API
 * (Microsoft.Network/networkWatchers, api-version 2019-02-01).
 *
 * Every operation is one row of a compact route table; the request pipeline is
 * a single generic function built on Web Standards (fetch, URL, Headers,
 * AbortController). All type declarations are erased at build time, so the
 * shipped bundle only contains the table and the shared request logic.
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

export interface SdkRequest {
  pathParams: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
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

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RETRYABLE: readonly number[] = [408, 429, 502, 503, 504];
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";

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
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  /** Shared request pipeline: URL building, retries, timeouts and error mapping. */
  async call(method: string, template: string, request: SdkRequest): Promise<unknown> {
    const url = this.buildUrl(buildPath(template, request.pathParams));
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
          return parsed;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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
}

export interface NetworkWatcherClient {
  listAllNetworkWatchers(params: SubscriptionScope): Promise<NetworkWatcherListResult | undefined>;
  listNetworkWatchers(params: ResourceGroupScope): Promise<NetworkWatcherListResult | undefined>;
  deleteNetworkWatcher(params: NetworkWatcherScope): Promise<void>;
  getNetworkWatcher(params: NetworkWatcherScope): Promise<NetworkWatcher | undefined>;
  updateNetworkWatcherTags(params: NetworkWatcherScope & { body: TagsObject }): Promise<NetworkWatcher | undefined>;
  createOrUpdateNetworkWatcher(
    params: NetworkWatcherScope & { body: NetworkWatcher }
  ): Promise<NetworkWatcher | undefined>;
  listAvailableProviders(params: NetworkWatcherScope & { body: JsonObject }): Promise<JsonObject | undefined>;
  getAzureReachabilityReport(params: NetworkWatcherScope & { body: JsonObject }): Promise<JsonObject | undefined>;
  setFlowLogConfiguration(
    params: NetworkWatcherScope & { body: FlowLogInformation }
  ): Promise<FlowLogInformation | undefined>;
  listConnectionMonitors(params: NetworkWatcherScope): Promise<ConnectionMonitorListResult | undefined>;
  deleteConnectionMonitor(params: ConnectionMonitorScope): Promise<void>;
  getConnectionMonitor(params: ConnectionMonitorScope): Promise<ConnectionMonitorResult | undefined>;
  createOrUpdateConnectionMonitor(
    params: ConnectionMonitorScope & { body: ConnectionMonitor }
  ): Promise<ConnectionMonitorResult | undefined>;
  queryConnectionMonitor(params: ConnectionMonitorScope): Promise<ConnectionMonitorQueryResult | undefined>;
  startConnectionMonitor(params: ConnectionMonitorScope): Promise<void>;
  stopConnectionMonitor(params: ConnectionMonitorScope): Promise<void>;
  checkConnectivity(params: NetworkWatcherScope & { body: JsonObject }): Promise<ConnectivityInformation | undefined>;
  verifyIpFlow(params: NetworkWatcherScope & { body: JsonObject }): Promise<VerificationIPFlowResult | undefined>;
  getNetworkConfigurationDiagnostic(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<JsonObject | undefined>;
  getNextHop(params: NetworkWatcherScope & { body: JsonObject }): Promise<NextHopResult | undefined>;
  listPacketCaptures(params: NetworkWatcherScope): Promise<PacketCaptureListResult | undefined>;
  deletePacketCapture(params: PacketCaptureScope): Promise<void>;
  getPacketCapture(params: PacketCaptureScope): Promise<PacketCaptureResult | undefined>;
  createPacketCapture(params: PacketCaptureScope & { body: PacketCapture }): Promise<PacketCaptureResult | undefined>;
  getPacketCaptureStatus(params: PacketCaptureScope): Promise<PacketCaptureQueryStatusResult | undefined>;
  stopPacketCapture(params: PacketCaptureScope): Promise<void>;
  getFlowLogStatus(params: NetworkWatcherScope & { body: JsonObject }): Promise<FlowLogInformation | undefined>;
  getTroubleshootingResult(
    params: NetworkWatcherScope & { body: JsonObject }
  ): Promise<TroubleshootingResult | undefined>;
  getVmSecurityRules(params: NetworkWatcherScope & { body: JsonObject }): Promise<JsonObject | undefined>;
  getTopology(params: NetworkWatcherScope & { body: JsonObject }): Promise<JsonObject | undefined>;
  getTroubleshooting(params: NetworkWatcherScope & { body: JsonObject }): Promise<TroubleshootingResult | undefined>;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const W = `${RG}/providers/Microsoft.Network/networkWatchers`;
const WN = `${W}/{networkWatcherName}`;
const CM = `${WN}/connectionMonitors/{connectionMonitorName}`;
const PC = `${WN}/packetCaptures/{packetCaptureName}`;

type Route = readonly [method: string, path: string, operationId: string, methodName: string];

const ROUTES: readonly Route[] = [
  ["GET", `${SUB}/providers/Microsoft.Network/networkWatchers`, "NetworkWatchers_ListAll", "listAllNetworkWatchers"],
  ["GET", W, "NetworkWatchers_List", "listNetworkWatchers"],
  ["DELETE", WN, "NetworkWatchers_Delete", "deleteNetworkWatcher"],
  ["GET", WN, "NetworkWatchers_Get", "getNetworkWatcher"],
  ["PATCH", WN, "NetworkWatchers_UpdateTags", "updateNetworkWatcherTags"],
  ["PUT", WN, "NetworkWatchers_CreateOrUpdate", "createOrUpdateNetworkWatcher"],
  ["POST", `${WN}/availableProvidersList`, "NetworkWatchers_ListAvailableProviders", "listAvailableProviders"],
  ["POST", `${WN}/azureReachabilityReport`, "NetworkWatchers_GetAzureReachabilityReport", "getAzureReachabilityReport"],
  ["POST", `${WN}/configureFlowLog`, "NetworkWatchers_SetFlowLogConfiguration", "setFlowLogConfiguration"],
  ["GET", `${WN}/connectionMonitors`, "ConnectionMonitors_List", "listConnectionMonitors"],
  ["DELETE", CM, "ConnectionMonitors_Delete", "deleteConnectionMonitor"],
  ["GET", CM, "ConnectionMonitors_Get", "getConnectionMonitor"],
  ["PUT", CM, "ConnectionMonitors_CreateOrUpdate", "createOrUpdateConnectionMonitor"],
  ["POST", `${CM}/query`, "ConnectionMonitors_Query", "queryConnectionMonitor"],
  ["POST", `${CM}/start`, "ConnectionMonitors_Start", "startConnectionMonitor"],
  ["POST", `${CM}/stop`, "ConnectionMonitors_Stop", "stopConnectionMonitor"],
  ["POST", `${WN}/connectivityCheck`, "NetworkWatchers_CheckConnectivity", "checkConnectivity"],
  ["POST", `${WN}/ipFlowVerify`, "NetworkWatchers_VerifyIPFlow", "verifyIpFlow"],
  ["POST", `${WN}/networkConfigurationDiagnostic`, "NetworkWatchers_GetNetworkConfigurationDiagnostic", "getNetworkConfigurationDiagnostic"],
  ["POST", `${WN}/nextHop`, "NetworkWatchers_GetNextHop", "getNextHop"],
  ["GET", `${WN}/packetCaptures`, "PacketCaptures_List", "listPacketCaptures"],
  ["DELETE", PC, "PacketCaptures_Delete", "deletePacketCapture"],
  ["GET", PC, "PacketCaptures_Get", "getPacketCapture"],
  ["PUT", PC, "PacketCaptures_Create", "createPacketCapture"],
  ["POST", `${PC}/queryStatus`, "PacketCaptures_GetStatus", "getPacketCaptureStatus"],
  ["POST", `${PC}/stop`, "PacketCaptures_Stop", "stopPacketCapture"],
  ["POST", `${WN}/queryFlowLogStatus`, "NetworkWatchers_GetFlowLogStatus", "getFlowLogStatus"],
  ["POST", `${WN}/queryTroubleshootResult`, "NetworkWatchers_GetTroubleshootingResult", "getTroubleshootingResult"],
  ["POST", `${WN}/securityGroupView`, "NetworkWatchers_GetVMSecurityRules", "getVmSecurityRules"],
  ["POST", `${WN}/topology`, "NetworkWatchers_GetTopology", "getTopology"],
  ["POST", `${WN}/troubleshoot`, "NetworkWatchers_GetTroubleshooting", "getTroubleshooting"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

type GeneratedMethod = (this: NetworkWatcherClient, params?: Record<string, unknown>) => Promise<unknown>;

function paramNames(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

const prototype = NetworkWatcherClient.prototype as unknown as Record<string, GeneratedMethod>;
for (const [method, template, , methodName] of ROUTES) {
  const keys = paramNames(template);
  prototype[methodName] = async function (params = {}) {
    const pathParams: Record<string, string> = {};
    for (const key of keys) {
      const value = params[key];
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`${key} is required`);
      }
      pathParams[key] = value;
    }
    return this.call(method, template, { pathParams, body: params.body });
  };
}

export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
