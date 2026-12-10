/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher REST API (2017-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface NetworkWatcherProperties {
  provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

export interface NetworkWatcher extends Resource {
  etag?: string;
  properties?: NetworkWatcherProperties;
}

export interface NetworkWatcherListResult {
  value?: NetworkWatcher[];
}

export interface RetentionPolicyParameters {
  days?: number;
  enabled?: boolean;
}

export interface FlowLogProperties {
  enabled: boolean;
  retentionPolicy?: RetentionPolicyParameters;
  storageId: string;
}

export interface FlowLogInformation {
  properties: FlowLogProperties;
  targetResourceId: string;
}

export interface FlowLogStatusParameters {
  targetResourceId: string;
}

export interface ConnectivitySource {
  port?: number;
  resourceId: string;
}

export interface ConnectivityDestination {
  address?: string;
  port?: number;
  resourceId?: string;
}

export interface ConnectivityParameters {
  destination: ConnectivityDestination;
  source: ConnectivitySource;
}

export interface ConnectivityIssue {
  context?: Record<string, string>[];
  origin?: string;
  severity?: string;
  type?: string;
}

export interface ConnectivityHop {
  address?: string;
  id?: string;
  issues?: ConnectivityIssue[];
  nextHopIds?: string[];
  resourceId?: string;
  type?: string;
}

export interface ConnectivityInformation {
  avgLatencyInMs?: number;
  connectionStatus?: string;
  hops?: ConnectivityHop[];
  maxLatencyInMs?: number;
  minLatencyInMs?: number;
  probesFailed?: number;
  probesSent?: number;
}

export interface VerificationIPFlowParameters {
  direction: "Inbound" | "Outbound";
  localIPAddress: string;
  localPort: string;
  protocol: "TCP" | "UDP";
  remoteIPAddress: string;
  remotePort: string;
  targetNicResourceId?: string;
  targetResourceId: string;
}

export interface VerificationIPFlowResult {
  access?: "Allow" | "Deny";
  ruleName?: string;
}

export interface NextHopParameters {
  destinationIPAddress: string;
  sourceIPAddress: string;
  targetNicResourceId?: string;
  targetResourceId: string;
}

export interface NextHopResult {
  nextHopIpAddress?: string;
  nextHopType?: string;
  routeTableId?: string;
}

export interface PacketCaptureFilter {
  localIPAddress?: string;
  localPort?: string;
  protocol?: "TCP" | "UDP" | "Any";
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
  provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

export interface PacketCaptureResult {
  etag?: string;
  id?: string;
  name?: string;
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

export interface QueryTroubleshootingParameters {
  targetResourceId: string;
}

export interface TroubleshootingProperties {
  storageId: string;
  storagePath: string;
}

export interface TroubleshootingParameters {
  properties: TroubleshootingProperties;
  targetResourceId: string;
}

export interface TroubleshootingRecommendedActions {
  actionId?: string;
  actionText?: string;
  actionUri?: string;
  actionUriText?: string;
}

export interface TroubleshootingDetails {
  detail?: string;
  id?: string;
  reasonType?: string;
  recommendedActions?: TroubleshootingRecommendedActions[];
  summary?: string;
}

export interface TroubleshootingResult {
  code?: string;
  endTime?: string;
  results?: TroubleshootingDetails[];
  startTime?: string;
}

export interface SecurityGroupViewParameters {
  targetResourceId: string;
}

export interface SecurityGroupNetworkInterface {
  id?: string;
  securityRuleAssociations?: Record<string, unknown>;
}

export interface SecurityGroupViewResult {
  networkInterfaces?: SecurityGroupNetworkInterface[];
}

export interface TopologyParameters {
  targetResourceGroupName: string;
}

export interface TopologyAssociation {
  associationType?: string;
  name?: string;
  resourceId?: string;
}

export interface TopologyResource {
  associations?: TopologyAssociation[];
  id?: string;
  location?: string;
  name?: string;
}

export interface Topology {
  createdDateTime?: string;
  id?: string;
  lastModified?: string;
  resources?: TopologyResource[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  subscriptionId?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface WatcherScope extends ResourceGroupScope {
  networkWatcherName: string;
}

export interface PacketCaptureScope extends WatcherScope {
  packetCaptureName: string;
}

export interface CreateOrUpdateWatcherParams extends WatcherScope {
  body: NetworkWatcher;
}

export interface CreatePacketCaptureParams extends PacketCaptureScope {
  body: PacketCapture;
}

export interface SetFlowLogConfigurationParams extends WatcherScope {
  body: FlowLogInformation;
}

export interface CheckConnectivityParams extends WatcherScope {
  body: ConnectivityParameters;
}

export interface VerifyIPFlowParams extends WatcherScope {
  body: VerificationIPFlowParameters;
}

export interface GetNextHopParams extends WatcherScope {
  body: NextHopParameters;
}

export interface GetFlowLogStatusParams extends WatcherScope {
  body: FlowLogStatusParameters;
}

export interface GetTroubleshootingResultParams extends WatcherScope {
  body: QueryTroubleshootingParameters;
}

export interface GetVMSecurityRulesParams extends WatcherScope {
  body: SecurityGroupViewParameters;
}

export interface GetTopologyParams extends WatcherScope {
  body: TopologyParameters;
}

export interface GetTroubleshootingParams extends WatcherScope {
  body: TroubleshootingParameters;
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

const SUBSCRIPTION_WATCHERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const GROUP_WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${GROUP_WATCHERS}/{networkWatcherName}`;
const CAPTURE = `${WATCHER}/packetCaptures/{packetCaptureName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: SUBSCRIPTION_WATCHERS, operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: GROUP_WATCHERS, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER, operationId: "NetworkWatchers_Get" },
  { method: "PUT", path: WATCHER, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "POST", path: `${WATCHER}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHER}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: `${WATCHER}/packetCaptures`, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: CAPTURE, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: CAPTURE, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: CAPTURE, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${CAPTURE}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${CAPTURE}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHER}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${WATCHER}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${WATCHER}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHER}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHER}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string | undefined): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireBody(name: string, value: unknown): unknown {
  if (value === undefined || value === null) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function groupWatchersPath(scope: ResourceGroupScope): string {
  return buildPath(GROUP_WATCHERS, {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
  });
}

function watcherPath(scope: WatcherScope): string {
  return buildPath(WATCHER, {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    networkWatcherName: requireValue("networkWatcherName", scope.networkWatcherName),
  });
}

function capturePath(scope: PacketCaptureScope): string {
  return buildPath(CAPTURE, {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
    networkWatcherName: requireValue("networkWatcherName", scope.networkWatcherName),
    packetCaptureName: requireValue("packetCaptureName", scope.packetCaptureName),
  });
}

export class NetworkWatcherClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async post<T>(scope: WatcherScope, action: string, body: unknown): Promise<T> {
    return this.request<T>("POST", `${watcherPath(scope)}/${action}`, {}, requireBody("body", body));
  }

  /** Gets all network watchers by subscription. */
  async listAll(params: SubscriptionScope): Promise<NetworkWatcherListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<NetworkWatcherListResult | undefined>(
      "GET",
      buildPath(SUBSCRIPTION_WATCHERS, { subscriptionId }),
      {}
    );
  }

  /** Gets all network watchers by resource group. */
  async list(params: ResourceGroupScope): Promise<NetworkWatcherListResult | undefined> {
    return this.request<NetworkWatcherListResult | undefined>("GET", groupWatchersPath(params), {});
  }

  /** Deletes the specified network watcher resource. */
  async delete(params: WatcherScope): Promise<void> {
    await this.request<undefined>("DELETE", watcherPath(params), {});
  }

  /** Gets the specified network watcher by resource group. */
  async get(params: WatcherScope): Promise<NetworkWatcher | undefined> {
    return this.request<NetworkWatcher | undefined>("GET", watcherPath(params), {});
  }

  /** Creates or updates a network watcher in the specified resource group. */
  async createOrUpdate(params: CreateOrUpdateWatcherParams): Promise<NetworkWatcher | undefined> {
    return this.request<NetworkWatcher | undefined>("PUT", watcherPath(params), {}, requireBody("body", params.body));
  }

  /** Configures flow log on a specified resource. */
  async setFlowLogConfiguration(params: SetFlowLogConfigurationParams): Promise<FlowLogInformation | undefined> {
    return this.post<FlowLogInformation | undefined>(params, "configureFlowLog", params.body);
  }

  /** Verifies the possibility of establishing a direct TCP connection. */
  async checkConnectivity(params: CheckConnectivityParams): Promise<ConnectivityInformation | undefined> {
    return this.post<ConnectivityInformation | undefined>(params, "connectivityCheck", params.body);
  }

  /** Verifies IP flow from the specified VM to a location given the configured NSG rules. */
  async verifyIPFlow(params: VerifyIPFlowParams): Promise<VerificationIPFlowResult | undefined> {
    return this.post<VerificationIPFlowResult | undefined>(params, "ipFlowVerify", params.body);
  }

  /** Gets the next hop from the specified VM. */
  async getNextHop(params: GetNextHopParams): Promise<NextHopResult | undefined> {
    return this.post<NextHopResult | undefined>(params, "nextHop", params.body);
  }

  /** Lists all packet capture sessions within the specified resource group. */
  async listPacketCaptures(params: WatcherScope): Promise<PacketCaptureListResult | undefined> {
    return this.request<PacketCaptureListResult | undefined>("GET", `${watcherPath(params)}/packetCaptures`, {});
  }

  /** Deletes the specified packet capture session. */
  async deletePacketCapture(params: PacketCaptureScope): Promise<void> {
    await this.request<undefined>("DELETE", capturePath(params), {});
  }

  /** Gets a packet capture session by name. */
  async getPacketCapture(params: PacketCaptureScope): Promise<PacketCaptureResult | undefined> {
    return this.request<PacketCaptureResult | undefined>("GET", capturePath(params), {});
  }

  /** Creates and starts a packet capture on the specified VM. */
  async createPacketCapture(params: CreatePacketCaptureParams): Promise<PacketCaptureResult | undefined> {
    return this.request<PacketCaptureResult | undefined>("PUT", capturePath(params), {}, requireBody("body", params.body));
  }

  /** Queries the status of a running packet capture session. */
  async getPacketCaptureStatus(params: PacketCaptureScope): Promise<PacketCaptureQueryStatusResult | undefined> {
    return this.request<PacketCaptureQueryStatusResult | undefined>("POST", `${capturePath(params)}/queryStatus`, {});
  }

  /** Stops a specified packet capture session. */
  async stopPacketCapture(params: PacketCaptureScope): Promise<void> {
    await this.request<undefined>("POST", `${capturePath(params)}/stop`, {});
  }

  /** Queries status of flow log on a specified resource. */
  async getFlowLogStatus(params: GetFlowLogStatusParams): Promise<FlowLogInformation | undefined> {
    return this.post<FlowLogInformation | undefined>(params, "queryFlowLogStatus", params.body);
  }

  /** Gets the last completed troubleshooting result on a specified resource. */
  async getTroubleshootingResult(params: GetTroubleshootingResultParams): Promise<TroubleshootingResult | undefined> {
    return this.post<TroubleshootingResult | undefined>(params, "queryTroubleshootResult", params.body);
  }

  /** Gets the configured and effective security group rules on the specified VM. */
  async getVMSecurityRules(params: GetVMSecurityRulesParams): Promise<SecurityGroupViewResult | undefined> {
    return this.post<SecurityGroupViewResult | undefined>(params, "securityGroupView", params.body);
  }

  /** Gets the current network topology by resource group. */
  async getTopology(params: GetTopologyParams): Promise<Topology | undefined> {
    return this.post<Topology | undefined>(params, "topology", params.body);
  }

  /** Initiates troubleshooting on a specified resource. */
  async getTroubleshooting(params: GetTroubleshootingParams): Promise<TroubleshootingResult | undefined> {
    return this.post<TroubleshootingResult | undefined>(params, "troubleshoot", params.body);
  }
}

export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
