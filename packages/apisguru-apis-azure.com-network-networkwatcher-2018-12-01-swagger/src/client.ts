/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (path parameters, query values, headers, JSON bodies)
 * is validated by the helpers in `./security` before a request is built.
 */

import {
  safeBaseUrl,
  safeHeaderValue,
  safeJsonBody,
  safeQueryValue,
  safeSegment,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER_PATH = `${WATCHERS_PATH}/{networkWatcherName}`;
const CONNECTION_MONITORS_PATH = `${WATCHER_PATH}/connectionMonitors`;
const CONNECTION_MONITOR_PATH = `${CONNECTION_MONITORS_PATH}/{connectionMonitorName}`;
const PACKET_CAPTURES_PATH = `${WATCHER_PATH}/packetCaptures`;
const PACKET_CAPTURE_PATH = `${PACKET_CAPTURES_PATH}/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_ListAll",
  },
  { method: "GET", path: WATCHERS_PATH, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER_PATH, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER_PATH, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER_PATH, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER_PATH, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER_PATH}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHER_PATH}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHER_PATH}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: CONNECTION_MONITORS_PATH, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: `${CONNECTION_MONITOR_PATH}/query`, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: `${CONNECTION_MONITOR_PATH}/start`, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: `${CONNECTION_MONITOR_PATH}/stop`, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: `${WATCHER_PATH}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER_PATH}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  {
    method: "POST",
    path: `${WATCHER_PATH}/networkConfigurationDiagnostic`,
    operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
  },
  { method: "POST", path: `${WATCHER_PATH}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: PACKET_CAPTURES_PATH, operationId: "PacketCaptures_List" },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON payload returned by the Azure resource manager. */
export type JsonObject = Record<string, unknown>;

/** Tags applied to a network watcher resource. */
export type ResourceTags = Record<string, string>;

/** Common Azure resource envelope fields. */
export interface AzureResource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Properties reported for a network watcher. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** A network watcher in a resource group. */
export interface NetworkWatcher extends AzureResource {
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Parameters supplied to update network watcher tags. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Information about the connection monitor. */
export interface ConnectionMonitorResult extends AzureResource {
  readonly properties?: JsonObject;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitor {
  readonly location?: string;
  readonly properties: JsonObject;
  readonly tags?: ResourceTags;
}

/** List of connection states snapshots. */
export interface ConnectionMonitorQueryResult {
  readonly sourceStatus?: "Unknown" | "Active" | "Inactive";
  readonly states?: readonly JsonObject[];
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JsonObject;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Parameters that define the create packet capture operation. */
export interface PacketCapture {
  readonly properties: JsonObject;
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly string[];
  readonly packetCaptureStatus?: "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";
  readonly stopReason?: string;
}

/** Information on the configuration of flow log and traffic analytics. */
export interface FlowLogInformation {
  readonly flowAnalyticsConfiguration?: JsonObject;
  readonly properties: JsonObject;
  readonly targetResourceId: string;
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly results?: readonly JsonObject[];
  readonly startTime?: string;
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly JsonObject[];
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly createdDateTime?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly resources?: readonly JsonObject[];
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** The information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: string;
  readonly routeTableId?: string;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded";
  readonly hops?: readonly JsonObject[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Results of network configuration diagnostic on the target resource. */
export interface NetworkConfigurationDiagnosticResponse {
  readonly results?: readonly JsonObject[];
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries: readonly JsonObject[];
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel: string;
  readonly providerLocation: JsonObject;
  readonly reachabilityReport: readonly JsonObject[];
}

/** The error object. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

/** Constructor options for {@link NetworkWatcherClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by subscription-wide operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by network-watcher scoped operations. */
export interface WatcherParams extends SubscriptionParams {
  resourceGroupName: string;
  networkWatcherName: string;
}

/** Options accepted by connection monitor scoped operations. */
export interface ConnectionMonitorParams extends WatcherParams {
  connectionMonitorName: string;
}

/** Options accepted by packet capture scoped operations. */
export interface PacketCaptureParams extends WatcherParams {
  packetCaptureName: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new NetworkWatcherClient({ accessToken: token });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub" });
 */
export class NetworkWatcherClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = safeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.origin + base.pathname.replace(/\/$/, "");
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Refuses any resolved URL whose origin differs from the configured base
   * (origin override / SSRF), and any non-http(s) protocol.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    if (/[\r\n\u0000-\u001f]/.test(path)) {
      throw new Error("Illegal character in endpoint path");
    }
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not embed credentials");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeQueryValue(String(value), key));
      }
    }
    return url;
  }

  private version(params: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private watcherBase(params: WatcherParams): string {
    return (
      `/subscriptions/${safeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${safeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/networkWatchers/${safeSegment(params.networkWatcherName, "networkWatcherName")}`
    );
  }

  private monitorPath(params: ConnectionMonitorParams): string {
    return `${this.watcherBase(params)}/connectionMonitors/${safeSegment(params.connectionMonitorName, "connectionMonitorName")}`;
  }

  private capturePath(params: PacketCaptureParams): string {
    return `${this.watcherBase(params)}/packetCaptures/${safeSegment(params.packetCaptureName, "packetCaptureName")}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` — list all watchers. */
  async networkWatchersListAll(params: SubscriptionParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    const path = `/subscriptions/${safeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkWatchers`;
    return this.request<NetworkWatcherListResult>("GET", path, this.version(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersList(params: WatcherGroupParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    const path =
      `/subscriptions/${safeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${safeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkWatchers";
    return this.request<NetworkWatcherListResult>("GET", path, this.version(params), undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("GET", this.watcherBase(params), this.version(params), undefined, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersCreateOrUpdate(
    params: WatcherParams & { body: NetworkWatcher },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PUT", this.watcherBase(params), this.version(params), params.body, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersUpdateTags(
    params: WatcherParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PATCH", this.watcherBase(params), this.version(params), params.body, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersDelete(params: WatcherParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.watcherBase(params), this.version(params), undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList`. */
  async networkWatchersListAvailableProviders(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    return this.request<AvailableProvidersList>(
      "POST",
      `${this.watcherBase(params)}/availableProvidersList`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport`. */
  async networkWatchersGetAzureReachabilityReport(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    return this.request<AzureReachabilityReport>(
      "POST",
      `${this.watcherBase(params)}/azureReachabilityReport`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog`. */
  async networkWatchersSetFlowLogConfiguration(
    params: WatcherParams & { body: FlowLogInformation },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherBase(params)}/configureFlowLog`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}/connectionMonitors`. */
  async connectionMonitorsList(
    params: WatcherParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorListResult> {
    return this.request<ConnectionMonitorListResult>(
      "GET",
      `${this.watcherBase(params)}/connectionMonitors`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}`. */
  async connectionMonitorsGet(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>("GET", this.monitorPath(params), this.version(params), undefined, options);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}`. */
  async connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorParams & { body: ConnectionMonitor },
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>("PUT", this.monitorPath(params), this.version(params), params.body, options);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}`. */
  async connectionMonitorsDelete(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.monitorPath(params), this.version(params), undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query`. */
  async connectionMonitorsQuery(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorQueryResult> {
    return this.request<ConnectionMonitorQueryResult>(
      "POST",
      `${this.monitorPath(params)}/query`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start`. */
  async connectionMonitorsStart(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.monitorPath(params)}/start`, this.version(params), undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop`. */
  async connectionMonitorsStop(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.monitorPath(params)}/stop`, this.version(params), undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck`. */
  async networkWatchersCheckConnectivity(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    return this.request<ConnectivityInformation>(
      "POST",
      `${this.watcherBase(params)}/connectivityCheck`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify`. */
  async networkWatchersVerifyIPFlow(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.request<VerificationIPFlowResult>(
      "POST",
      `${this.watcherBase(params)}/ipFlowVerify`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`. */
  async networkWatchersGetNetworkConfigurationDiagnostic(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<NetworkConfigurationDiagnosticResponse> {
    return this.request<NetworkConfigurationDiagnosticResponse>(
      "POST",
      `${this.watcherBase(params)}/networkConfigurationDiagnostic`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop`. */
  async networkWatchersGetNextHop(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.request<NextHopResult>(
      "POST",
      `${this.watcherBase(params)}/nextHop`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures`. */
  async packetCapturesList(params: WatcherParams, options: RequestOptions = {}): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>(
      "GET",
      `${this.watcherBase(params)}/packetCaptures`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>("GET", this.capturePath(params), this.version(params), undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesCreate(
    params: PacketCaptureParams & { body: PacketCapture },
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>("PUT", this.capturePath(params), this.version(params), params.body, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.capturePath(params), this.version(params), undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.request<PacketCaptureQueryStatusResult>(
      "POST",
      `${this.capturePath(params)}/queryStatus`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop`. */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.capturePath(params)}/stop`, this.version(params), undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus`. */
  async networkWatchersGetFlowLogStatus(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherBase(params)}/queryFlowLogStatus`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult`. */
  async networkWatchersGetTroubleshootingResult(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherBase(params)}/queryTroubleshootResult`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView`. */
  async networkWatchersGetVMSecurityRules(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.request<SecurityGroupViewResult>(
      "POST",
      `${this.watcherBase(params)}/securityGroupView`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology`. */
  async networkWatchersGetTopology(params: WatcherParams & { body: JsonObject }, options: RequestOptions = {}): Promise<Topology> {
    return this.request<Topology>(
      "POST",
      `${this.watcherBase(params)}/topology`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot`. */
  async networkWatchersGetTroubleshooting(
    params: WatcherParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherBase(params)}/troubleshoot`,
      this.version(params),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : safeJsonBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderValue(key, "header name"), safeHeaderValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderValue(this.accessToken, "accessToken")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Options accepted by resource-group-wide watcher listing. */
export interface WatcherGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
