/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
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
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList",
    operationId: "NetworkWatchers_ListAvailableProviders",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport",
    operationId: "NetworkWatchers_GetAzureReachabilityReport",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog",
    operationId: "NetworkWatchers_SetFlowLogConfiguration",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors",
    operationId: "ConnectionMonitors_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
    operationId: "ConnectionMonitors_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
    operationId: "ConnectionMonitors_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
    operationId: "ConnectionMonitors_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query",
    operationId: "ConnectionMonitors_Query",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start",
    operationId: "ConnectionMonitors_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop",
    operationId: "ConnectionMonitors_Stop",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck",
    operationId: "NetworkWatchers_CheckConnectivity",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify",
    operationId: "NetworkWatchers_VerifyIPFlow",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic",
    operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop",
    operationId: "NetworkWatchers_GetNextHop",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
    operationId: "PacketCaptures_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus",
    operationId: "PacketCaptures_GetStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop",
    operationId: "PacketCaptures_Stop",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus",
    operationId: "NetworkWatchers_GetFlowLogStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult",
    operationId: "NetworkWatchers_GetTroubleshootingResult",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView",
    operationId: "NetworkWatchers_GetVMSecurityRules",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology",
    operationId: "NetworkWatchers_GetTopology",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot",
    operationId: "NetworkWatchers_GetTroubleshooting",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by the Network Watcher action endpoints. */
export type JsonObject = Record<string, unknown>;

/** Common ARM resource shape used by Network Watcher resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** A Network Watcher resource. */
export interface NetworkWatcher extends Resource {
  readonly properties?: { readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed" };
}

/** List of Network Watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Error payload returned by the ARM `default` response. */
export interface ErrorResponse {
  readonly error?: { readonly code?: string; readonly message?: string; readonly target?: string };
}

/** Tags-only patch body accepted by `PATCH` on a Network Watcher. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Body of the available providers list action. */
export interface AvailableProvidersListParameters {
  readonly azureLocations?: readonly string[];
  readonly city?: string;
  readonly country?: string;
  readonly state?: string;
}

/** Geographic location used by the Azure reachability report. */
export interface AzureReachabilityReportLocation {
  readonly country: string;
  readonly state?: string;
  readonly city?: string;
}

/** Body of the Azure reachability report action. */
export interface AzureReachabilityReportParameters {
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly startTime: string;
  readonly endTime: string;
  readonly azureLocations?: readonly string[];
  readonly providers?: readonly string[];
}

/** Retention policy of a flow log. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Traffic analytics configuration of a flow log. */
export interface TrafficAnalyticsProperties {
  readonly networkWatcherFlowAnalyticsConfiguration: {
    readonly enabled: boolean;
    readonly workspaceId: string;
    readonly workspaceRegion: string;
    readonly workspaceResourceId: string;
  };
}

/** Flow log configuration body. */
export interface FlowLogInformation {
  readonly targetResourceId: string;
  readonly properties: {
    readonly storageId: string;
    readonly enabled: boolean;
    readonly retentionPolicy?: RetentionPolicyParameters;
  };
  readonly flowAnalyticsConfiguration?: TrafficAnalyticsProperties;
}

/** Body used to query the flow log status of a resource. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Body of the troubleshooting action. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: { readonly storageId: string; readonly storagePath: string };
}

/** Body used to query a troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Body of the security group view action. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Sub-resource reference used by the topology action. */
export interface SubResource {
  readonly id?: string;
}

/** Body of the topology action. */
export interface TopologyParameters {
  readonly targetResourceGroupName?: string;
  readonly targetVirtualNetwork?: SubResource;
  readonly targetSubnet?: SubResource;
}

/** Body of the IP flow verify action. */
export interface VerificationIPFlowParameters {
  readonly targetResourceId: string;
  readonly direction: "Inbound" | "Outbound";
  readonly protocol: "TCP" | "UDP";
  readonly localPort: string;
  readonly remotePort: string;
  readonly localIPAddress: string;
  readonly remoteIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** Body of the next hop action. */
export interface NextHopParameters {
  readonly targetResourceId: string;
  readonly sourceIPAddress: string;
  readonly destinationIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** Source of a connectivity check. */
export interface ConnectivitySource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Destination of a connectivity check. */
export interface ConnectivityDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Body of the connectivity check action. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource;
  readonly destination: ConnectivityDestination;
  readonly protocol?: "Tcp" | "Http" | "Https" | "Icmp";
  readonly protocolConfiguration?: JsonObject;
}

/** One traffic query of the network configuration diagnostic action. */
export interface TrafficQuery {
  readonly direction: "Inbound" | "Outbound";
  readonly protocol: string;
  readonly source: string;
  readonly destination: string;
  readonly destinationPort: string;
}

/** Body of the network configuration diagnostic action. */
export interface NetworkConfigurationDiagnosticParameters {
  readonly targetResourceId: string;
  readonly queries: readonly TrafficQuery[];
}

/** Source of a connection monitor. */
export interface ConnectionMonitorSource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Destination of a connection monitor. */
export interface ConnectionMonitorDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters used to create a connection monitor. */
export interface ConnectionMonitorParameters {
  readonly source: ConnectionMonitorSource;
  readonly destination: ConnectionMonitorDestination;
  readonly autoStart?: boolean;
  readonly monitoringIntervalInSeconds?: number;
}

/** Connection monitor resource body. */
export interface ConnectionMonitor {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties: ConnectionMonitorParameters;
}

/** Filter applied to a packet capture session. */
export interface PacketCaptureFilter {
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly remoteIPAddress?: string;
  readonly remotePort?: string;
}

/** Storage location of a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly storageId?: string;
  readonly storagePath?: string;
  readonly filePath?: string;
}

/** Parameters used to create a packet capture session. */
export interface PacketCaptureParameters {
  readonly target: string;
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly bytesToCapturePerPacket?: number;
  readonly totalBytesPerSession?: number;
  readonly timeLimitInSeconds?: number;
  readonly filters?: readonly PacketCaptureFilter[];
}

/** Packet capture resource body. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Constructor options for {@link OrchidClient}. */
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

/** Path parameters shared by every operation of the service. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for Network Watcher scoped operations. */
export interface WatcherParams extends ResourceGroupParams {
  networkWatcherName: string;
}

/** Path parameters for connection monitor operations. */
export interface ConnectionMonitorParams extends WatcherParams {
  connectionMonitorName: string;
}

/** Path parameters for packet capture operations. */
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER_PREFIX = "/providers/Microsoft.Network/networkWatchers";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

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
 * const client = new OrchidClient({ accessToken: token });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${PROVIDER_PREFIX}`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      this.collectionPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("GET", this.watcherPath(params), this.query(params), undefined, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersCreateOrUpdate(
    params: WatcherParams,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PUT", this.watcherPath(params), this.query(params), body, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersUpdateTags(
    params: WatcherParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PATCH", this.watcherPath(params), this.query(params), body, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersDelete(params: WatcherParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.watcherPath(params), this.query(params), undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList`. */
  async networkWatchersListAvailableProviders(
    params: WatcherParams,
    body: AvailableProvidersListParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.watcherPath(params)}/availableProvidersList`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport`. */
  async networkWatchersGetAzureReachabilityReport(
    params: WatcherParams,
    body: AzureReachabilityReportParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.watcherPath(params)}/azureReachabilityReport`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog`. */
  async networkWatchersSetFlowLogConfiguration(
    params: WatcherParams,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(params)}/configureFlowLog`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus`. */
  async networkWatchersGetFlowLogStatus(
    params: WatcherParams,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(params)}/queryFlowLogStatus`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck`. */
  async networkWatchersCheckConnectivity(
    params: WatcherParams,
    body: ConnectivityParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.watcherPath(params)}/connectivityCheck`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify`. */
  async networkWatchersVerifyIpFlow(
    params: WatcherParams,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${this.watcherPath(params)}/ipFlowVerify`, this.query(params), body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`. */
  async networkWatchersGetNetworkConfigurationDiagnostic(
    params: WatcherParams,
    body: NetworkConfigurationDiagnosticParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.watcherPath(params)}/networkConfigurationDiagnostic`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop`. */
  async networkWatchersGetNextHop(
    params: WatcherParams,
    body: NextHopParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${this.watcherPath(params)}/nextHop`, this.query(params), body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult`. */
  async networkWatchersGetTroubleshootingResult(
    params: WatcherParams,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.watcherPath(params)}/queryTroubleshootResult`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView`. */
  async networkWatchersGetVmSecurityRules(
    params: WatcherParams,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.watcherPath(params)}/securityGroupView`,
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology`. */
  async networkWatchersGetTopology(
    params: WatcherParams,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${this.watcherPath(params)}/topology`, this.query(params), body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot`. */
  async networkWatchersGetTroubleshooting(
    params: WatcherParams,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.watcherPath(params)}/troubleshoot`,
      this.query(params),
      body,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}/connectionMonitors`. */
  async connectionMonitorsList(params: WatcherParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `${this.watcherPath(params)}/connectionMonitors`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}`. */
  async connectionMonitorsGet(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.connectionMonitorPath(params), this.query(params), undefined, options);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}`. */
  async connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorParams,
    body: ConnectionMonitor,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.connectionMonitorPath(params), this.query(params), body, options);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}`. */
  async connectionMonitorsDelete(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.connectionMonitorPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query`. */
  async connectionMonitorsQuery(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.connectionMonitorPath(params)}/query`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start`. */
  async connectionMonitorsStart(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.connectionMonitorPath(params)}/start`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop`. */
  async connectionMonitorsStop(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.connectionMonitorPath(params)}/stop`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures`. */
  async packetCapturesList(params: WatcherParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `${this.watcherPath(params)}/packetCaptures`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.packetCapturePath(params), this.query(params), undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesCreate(
    params: PacketCaptureParams,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.packetCapturePath(params), this.query(params), body, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.packetCapturePath(params), this.query(params), undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  async packetCapturesGetStatus(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.packetCapturePath(params)}/queryStatus`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop`. */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.packetCapturePath(params)}/stop`,
      this.query(params),
      undefined,
      options
    );
  }

  private query(params: SubscriptionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      PROVIDER_PREFIX
    );
  }

  private watcherPath(params: WatcherParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.networkWatcherName, "networkWatcherName")}`;
  }

  private connectionMonitorPath(params: ConnectionMonitorParams): string {
    return `${this.watcherPath(params)}/connectionMonitors/${encodeSegment(
      params.connectionMonitorName,
      "connectionMonitorName"
    )}`;
  }

  private packetCapturePath(params: PacketCaptureParams): string {
    return `${this.watcherPath(params)}/packetCaptures/${encodeSegment(params.packetCaptureName, "packetCaptureName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
