/**
 * Zero-dependency TypeScript SDK for Azure Network Watcher
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger`).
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

/** RFC 7807 style error payload returned by the Network API. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

/** Common ARM resource shape shared by every Network Watcher resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
}

/** A network watcher in a resource group. */
export interface NetworkWatcher extends Resource {
  readonly properties?: {
    readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed" | string;
  };
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Information about a connection monitor. */
export interface ConnectionMonitorResult extends Resource {
  readonly properties?: {
    readonly autoStart?: boolean;
    readonly monitoringIntervalInSeconds?: number;
    readonly monitoringStatus?: string;
    readonly provisioningState?: string;
    readonly startTime?: string;
    readonly source?: { readonly port?: number; readonly resourceId?: string };
    readonly destination?: {
      readonly address?: string;
      readonly port?: number;
      readonly resourceId?: string;
    };
  };
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** List of connection states snapshots. */
export interface ConnectionMonitorQueryResult {
  readonly sourceStatus?: "Uknown" | "Active" | "Inactive" | string;
  readonly states?: readonly Record<string, unknown>[];
}

/** Information about a packet capture session. */
export interface PacketCaptureResult extends Resource {
  readonly properties?: {
    readonly bytesToCapturePerPacket?: number;
    readonly filters?: readonly Record<string, unknown>[];
    readonly provisioningState?: string;
    readonly storageLocation?: {
      readonly filePath?: string;
      readonly storageId?: string;
      readonly storagePath?: string;
    };
    readonly target?: string;
    readonly timeLimitInSeconds?: number;
    readonly totalBytesPerSession?: number;
  };
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly string[];
  readonly packetCaptureStatus?: "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown" | string;
  readonly stopReason?: string;
}

/** Information on the configuration of flow log and traffic analytics. */
export interface FlowLogInformation {
  readonly targetResourceId?: string;
  readonly properties?: {
    readonly enabled?: boolean;
    readonly storageId?: string;
    readonly retentionPolicy?: { readonly days?: number; readonly enabled?: boolean };
  };
  readonly flowAnalyticsConfiguration?: Record<string, unknown>;
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly startTime?: string;
  readonly results?: readonly Record<string, unknown>[];
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly Record<string, unknown>[];
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly createdDateTime?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly resources?: readonly Record<string, unknown>[];
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries?: readonly Record<string, unknown>[];
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel?: string;
  readonly providerLocation?: Record<string, unknown>;
  readonly reachabilityReport?: readonly Record<string, unknown>[];
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded" | string;
  readonly hops?: readonly Record<string, unknown>[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny" | string;
  readonly ruleName?: string;
}

/** Results of network configuration diagnostic on the target resource. */
export interface NetworkConfigurationDiagnosticResponse {
  readonly results?: readonly Record<string, unknown>[];
}

/** The information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: string;
  readonly routeTableId?: string;
}

/** Path parameters shared by every Network Watcher operation. */
export interface NetworkWatcherPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly networkWatcherName: string;
}

/** Path parameters for connection monitor operations. */
export interface ConnectionMonitorPathParams extends NetworkWatcherPathParams {
  readonly connectionMonitorName: string;
}

/** Path parameters for packet capture operations. */
export interface PacketCapturePathParams extends NetworkWatcherPathParams {
  readonly packetCaptureName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Client API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** OAuth2 bearer access token for Azure Active Directory. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for Azure Network Watcher.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "subid" });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  static expandPath(template: string, params: Record<string, unknown>): string {
    const expanded = template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
      const value = params[key];
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    if (expanded.includes("{")) {
      throw new Error("Unresolved path parameter");
    }
    return expanded;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` — gets all network watchers by subscription. */
  async networkWatchersListAll(
    params: { subscriptionId: string },
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      { subscriptionId: params.subscriptionId }
    );
    return this.request<NetworkWatcherListResult>("GET", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` — gets all network watchers by resource group. */
  async networkWatchersList(
    params: { subscriptionId: string; resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<NetworkWatcherListResult>("GET", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `DELETE /.../networkWatchers/{networkWatcherName}` — deletes the specified network watcher resource. */
  async networkWatchersDelete(params: NetworkWatcherPathParams, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { ...params }
    );
    return this.request<void>("DELETE", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `GET /.../networkWatchers/{networkWatcherName}` — gets the specified network watcher by resource group. */
  async networkWatchersGet(
    params: NetworkWatcherPathParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { ...params }
    );
    return this.request<NetworkWatcher>("GET", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `PATCH /.../networkWatchers/{networkWatcherName}` — updates a network watcher tags. */
  async networkWatchersUpdateTags(
    params: NetworkWatcherPathParams & { readonly body: { readonly tags?: Record<string, string> } },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { ...params }
    );
    return this.request<NetworkWatcher>(
      "PATCH",
      path,
      { "api-version": this.apiVersion },
      { tags: params.body.tags },
      options
    );
  }

  /** `PUT /.../networkWatchers/{networkWatcherName}` — creates or updates a network watcher. */
  async networkWatchersCreateOrUpdate(
    params: NetworkWatcherPathParams & { readonly body: NetworkWatcher },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { ...params }
    );
    return this.request<NetworkWatcher>("PUT", path, { "api-version": this.apiVersion }, params.body, options);
  }

  /** `POST /.../availableProvidersList` — lists all available internet service providers for a region. */
  async networkWatchersListAvailableProviders(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList",
      { ...params }
    );
    return this.request<AvailableProvidersList>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../azureReachabilityReport` — gets the relative latency score for providers. */
  async networkWatchersGetAzureReachabilityReport(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport",
      { ...params }
    );
    return this.request<AzureReachabilityReport>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../configureFlowLog` — configures flow log and traffic analytics. */
  async networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherPathParams & { readonly body: FlowLogInformation },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog",
      { ...params }
    );
    return this.request<FlowLogInformation>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /.../connectionMonitors` — lists all connection monitors for a Network Watcher. */
  async connectionMonitorsList(
    params: NetworkWatcherPathParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorListResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors",
      { ...params }
    );
    return this.request<ConnectionMonitorListResult>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /.../connectionMonitors/{connectionMonitorName}` — deletes the specified connection monitor. */
  async connectionMonitorsDelete(params: ConnectionMonitorPathParams, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
      { ...params }
    );
    return this.request<void>("DELETE", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `GET /.../connectionMonitors/{connectionMonitorName}` — gets a connection monitor by name. */
  async connectionMonitorsGet(
    params: ConnectionMonitorPathParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
      { ...params }
    );
    return this.request<ConnectionMonitorResult>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /.../connectionMonitors/{connectionMonitorName}` — creates or updates a connection monitor. */
  async connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
      { ...params }
    );
    return this.request<ConnectionMonitorResult>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../connectionMonitors/{connectionMonitorName}/query` — queries a snapshot of connection states. */
  async connectionMonitorsQuery(
    params: ConnectionMonitorPathParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorQueryResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query",
      { ...params }
    );
    return this.request<ConnectionMonitorQueryResult>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /.../connectionMonitors/{connectionMonitorName}/start` — starts the specified connection monitor. */
  async connectionMonitorsStart(params: ConnectionMonitorPathParams, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start",
      { ...params }
    );
    return this.request<void>("POST", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `POST /.../connectionMonitors/{connectionMonitorName}/stop` — stops the specified connection monitor. */
  async connectionMonitorsStop(params: ConnectionMonitorPathParams, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop",
      { ...params }
    );
    return this.request<void>("POST", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `POST /.../connectivityCheck` — verifies a direct TCP connection can be established. */
  async networkWatchersCheckConnectivity(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck",
      { ...params }
    );
    return this.request<ConnectivityInformation>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../ipFlowVerify` — verifies IP flow from the specified VM. */
  async networkWatchersVerifyIPFlow(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify",
      { ...params }
    );
    return this.request<VerificationIPFlowResult>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../networkConfigurationDiagnostic` — gets the network configuration diagnostic. */
  async networkWatchersGetNetworkConfigurationDiagnostic(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<NetworkConfigurationDiagnosticResponse> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic",
      { ...params }
    );
    return this.request<NetworkConfigurationDiagnosticResponse>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../nextHop` — gets the next hop from the specified VM. */
  async networkWatchersGetNextHop(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop",
      { ...params }
    );
    return this.request<NextHopResult>("POST", path, { "api-version": this.apiVersion }, params.body, options);
  }

  /** `GET /.../packetCaptures` — lists all packet capture sessions within a resource group. */
  async packetCapturesList(
    params: NetworkWatcherPathParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
      { ...params }
    );
    return this.request<PacketCaptureListResult>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE /.../packetCaptures/{packetCaptureName}` — deletes the specified packet capture session. */
  async packetCapturesDelete(params: PacketCapturePathParams, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      { ...params }
    );
    return this.request<void>("DELETE", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `GET /.../packetCaptures/{packetCaptureName}` — gets a packet capture session by name. */
  async packetCapturesGet(
    params: PacketCapturePathParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      { ...params }
    );
    return this.request<PacketCaptureResult>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /.../packetCaptures/{packetCaptureName}` — creates and starts a packet capture. */
  async packetCapturesCreate(
    params: PacketCapturePathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      { ...params }
    );
    return this.request<PacketCaptureResult>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../packetCaptures/{packetCaptureName}/queryStatus` — queries the status of a capture. */
  async packetCapturesGetStatus(
    params: PacketCapturePathParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus",
      { ...params }
    );
    return this.request<PacketCaptureQueryStatusResult>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /.../packetCaptures/{packetCaptureName}/stop` — stops a packet capture session. */
  async packetCapturesStop(params: PacketCapturePathParams, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop",
      { ...params }
    );
    return this.request<void>("POST", path, { "api-version": this.apiVersion }, undefined, options);
  }

  /** `POST /.../queryFlowLogStatus` — queries flow log and traffic analytics status. */
  async networkWatchersGetFlowLogStatus(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus",
      { ...params }
    );
    return this.request<FlowLogInformation>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../queryTroubleshootResult` — gets the last completed troubleshooting result. */
  async networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult",
      { ...params }
    );
    return this.request<TroubleshootingResult>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../securityGroupView` — gets the configured and effective security group rules. */
  async networkWatchersGetVMSecurityRules(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView",
      { ...params }
    );
    return this.request<SecurityGroupViewResult>(
      "POST",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST /.../topology` — gets the current network topology by resource group. */
  async networkWatchersGetTopology(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<Topology> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology",
      { ...params }
    );
    return this.request<Topology>("POST", path, { "api-version": this.apiVersion }, params.body, options);
  }

  /** `POST /.../troubleshoot` — initiates troubleshooting on a specified resource. */
  async networkWatchersGetTroubleshooting(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot",
      { ...params }
    );
    return this.request<TroubleshootingResult>(
      "POST",
      path,
      { "api-version": this.apiVersion },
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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
