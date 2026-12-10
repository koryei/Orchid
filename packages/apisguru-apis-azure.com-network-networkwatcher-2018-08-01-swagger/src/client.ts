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

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const COLLECTION = `${RESOURCE_GROUP}/providers/Microsoft.Network/networkWatchers`;
const SUBSCRIPTION_COLLECTION = `${SUBSCRIPTION}/providers/Microsoft.Network/networkWatchers`;
const WATCHER = `${COLLECTION}/{networkWatcherName}`;
const MONITOR = `${WATCHER}/connectionMonitors/{connectionMonitorName}`;
const CAPTURE = `${WATCHER}/packetCaptures/{packetCaptureName}`;

/** Compact `[method, path, operationId]` route table for the whole API. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", SUBSCRIPTION_COLLECTION, "NetworkWatchers_ListAll"],
  ["GET", COLLECTION, "NetworkWatchers_List"],
  ["DELETE", WATCHER, "NetworkWatchers_Delete"],
  ["GET", WATCHER, "NetworkWatchers_Get"],
  ["PATCH", WATCHER, "NetworkWatchers_UpdateTags"],
  ["PUT", WATCHER, "NetworkWatchers_CreateOrUpdate"],
  ["POST", `${WATCHER}/availableProvidersList`, "NetworkWatchers_ListAvailableProviders"],
  ["POST", `${WATCHER}/azureReachabilityReport`, "NetworkWatchers_GetAzureReachabilityReport"],
  ["POST", `${WATCHER}/configureFlowLog`, "NetworkWatchers_SetFlowLogConfiguration"],
  ["GET", `${WATCHER}/connectionMonitors`, "ConnectionMonitors_List"],
  ["DELETE", MONITOR, "ConnectionMonitors_Delete"],
  ["GET", MONITOR, "ConnectionMonitors_Get"],
  ["PUT", MONITOR, "ConnectionMonitors_CreateOrUpdate"],
  ["POST", `${MONITOR}/query`, "ConnectionMonitors_Query"],
  ["POST", `${MONITOR}/start`, "ConnectionMonitors_Start"],
  ["POST", `${MONITOR}/stop`, "ConnectionMonitors_Stop"],
  ["POST", `${WATCHER}/connectivityCheck`, "NetworkWatchers_CheckConnectivity"],
  ["POST", `${WATCHER}/ipFlowVerify`, "NetworkWatchers_VerifyIPFlow"],
  ["POST", `${WATCHER}/networkConfigurationDiagnostic`, "NetworkWatchers_GetNetworkConfigurationDiagnostic"],
  ["POST", `${WATCHER}/nextHop`, "NetworkWatchers_GetNextHop"],
  ["GET", `${WATCHER}/packetCaptures`, "PacketCaptures_List"],
  ["DELETE", CAPTURE, "PacketCaptures_Delete"],
  ["GET", CAPTURE, "PacketCaptures_Get"],
  ["PUT", CAPTURE, "PacketCaptures_Create"],
  ["POST", `${CAPTURE}/queryStatus`, "PacketCaptures_GetStatus"],
  ["POST", `${CAPTURE}/stop`, "PacketCaptures_Stop"],
  ["POST", `${WATCHER}/queryFlowLogStatus`, "NetworkWatchers_GetFlowLogStatus"],
  ["POST", `${WATCHER}/queryTroubleshootResult`, "NetworkWatchers_GetTroubleshootingResult"],
  ["POST", `${WATCHER}/securityGroupView`, "NetworkWatchers_GetVMSecurityRules"],
  ["POST", `${WATCHER}/topology`, "NetworkWatchers_GetTopology"],
  ["POST", `${WATCHER}/troubleshoot`, "NetworkWatchers_GetTroubleshooting"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-08-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function headerValue(value: string): string {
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

function parse(text: string, ok: boolean): unknown {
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
  private readonly token: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.token = options.accessToken;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 30_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  static expandPath(template: string, params: object): string {
    const values: Record<string, unknown> = { ...params };
    const expanded = template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
      const value = values[key];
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
    const base = this.baseUrl.replace(/\/$/, "");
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
  networkWatchersListAll(
    params: { subscriptionId: string },
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.send("GET", SUBSCRIPTION_COLLECTION, params, undefined, options);
  }

  /** `GET /.../networkWatchers` — gets all network watchers by resource group. */
  networkWatchersList(
    params: { subscriptionId: string; resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.send("GET", COLLECTION, params, undefined, options);
  }

  /** `DELETE /.../networkWatchers/{networkWatcherName}` — deletes the specified network watcher resource. */
  networkWatchersDelete(params: NetworkWatcherPathParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", WATCHER, params, undefined, options);
  }

  /** `GET /.../networkWatchers/{networkWatcherName}` — gets the specified network watcher by resource group. */
  networkWatchersGet(params: NetworkWatcherPathParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.send("GET", WATCHER, params, undefined, options);
  }

  /** `PATCH /.../networkWatchers/{networkWatcherName}` — updates a network watcher tags. */
  networkWatchersUpdateTags(
    params: NetworkWatcherPathParams & { readonly body: { readonly tags?: Record<string, string> } },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.send("PATCH", WATCHER, params, { tags: params.body.tags }, options);
  }

  /** `PUT /.../networkWatchers/{networkWatcherName}` — creates or updates a network watcher. */
  networkWatchersCreateOrUpdate(
    params: NetworkWatcherPathParams & { readonly body: NetworkWatcher },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.send("PUT", WATCHER, params, params.body, options);
  }

  /** `POST /.../availableProvidersList` — lists all available internet service providers for a region. */
  networkWatchersListAvailableProviders(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    return this.send("POST", `${WATCHER}/availableProvidersList`, params, params.body, options);
  }

  /** `POST /.../azureReachabilityReport` — gets the relative latency score for providers. */
  networkWatchersGetAzureReachabilityReport(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    return this.send("POST", `${WATCHER}/azureReachabilityReport`, params, params.body, options);
  }

  /** `POST /.../configureFlowLog` — configures flow log and traffic analytics. */
  networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherPathParams & { readonly body: FlowLogInformation },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.send("POST", `${WATCHER}/configureFlowLog`, params, params.body, options);
  }

  /** `GET /.../connectionMonitors` — lists all connection monitors for a Network Watcher. */
  connectionMonitorsList(
    params: NetworkWatcherPathParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorListResult> {
    return this.send("GET", `${WATCHER}/connectionMonitors`, params, undefined, options);
  }

  /** `DELETE /.../connectionMonitors/{connectionMonitorName}` — deletes the specified connection monitor. */
  connectionMonitorsDelete(params: ConnectionMonitorPathParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", MONITOR, params, undefined, options);
  }

  /** `GET /.../connectionMonitors/{connectionMonitorName}` — gets a connection monitor by name. */
  connectionMonitorsGet(
    params: ConnectionMonitorPathParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.send("GET", MONITOR, params, undefined, options);
  }

  /** `PUT /.../connectionMonitors/{connectionMonitorName}` — creates or updates a connection monitor. */
  connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.send("PUT", MONITOR, params, params.body, options);
  }

  /** `POST /.../connectionMonitors/{connectionMonitorName}/query` — queries a snapshot of connection states. */
  connectionMonitorsQuery(
    params: ConnectionMonitorPathParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorQueryResult> {
    return this.send("POST", `${MONITOR}/query`, params, undefined, options);
  }

  /** `POST /.../connectionMonitors/{connectionMonitorName}/start` — starts the specified connection monitor. */
  connectionMonitorsStart(params: ConnectionMonitorPathParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", `${MONITOR}/start`, params, undefined, options);
  }

  /** `POST /.../connectionMonitors/{connectionMonitorName}/stop` — stops the specified connection monitor. */
  connectionMonitorsStop(params: ConnectionMonitorPathParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", `${MONITOR}/stop`, params, undefined, options);
  }

  /** `POST /.../connectivityCheck` — verifies a direct TCP connection can be established. */
  networkWatchersCheckConnectivity(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    return this.send("POST", `${WATCHER}/connectivityCheck`, params, params.body, options);
  }

  /** `POST /.../ipFlowVerify` — verifies IP flow from the specified VM. */
  networkWatchersVerifyIPFlow(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.send("POST", `${WATCHER}/ipFlowVerify`, params, params.body, options);
  }

  /** `POST /.../networkConfigurationDiagnostic` — gets the network configuration diagnostic. */
  networkWatchersGetNetworkConfigurationDiagnostic(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<NetworkConfigurationDiagnosticResponse> {
    return this.send("POST", `${WATCHER}/networkConfigurationDiagnostic`, params, params.body, options);
  }

  /** `POST /.../nextHop` — gets the next hop from the specified VM. */
  networkWatchersGetNextHop(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.send("POST", `${WATCHER}/nextHop`, params, params.body, options);
  }

  /** `GET /.../packetCaptures` — lists all packet capture sessions within a resource group. */
  packetCapturesList(
    params: NetworkWatcherPathParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    return this.send("GET", `${WATCHER}/packetCaptures`, params, undefined, options);
  }

  /** `DELETE /.../packetCaptures/{packetCaptureName}` — deletes the specified packet capture session. */
  packetCapturesDelete(params: PacketCapturePathParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", CAPTURE, params, undefined, options);
  }

  /** `GET /.../packetCaptures/{packetCaptureName}` — gets a packet capture session by name. */
  packetCapturesGet(params: PacketCapturePathParams, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    return this.send("GET", CAPTURE, params, undefined, options);
  }

  /** `PUT /.../packetCaptures/{packetCaptureName}` — creates and starts a packet capture. */
  packetCapturesCreate(
    params: PacketCapturePathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.send("PUT", CAPTURE, params, params.body, options);
  }

  /** `POST /.../packetCaptures/{packetCaptureName}/queryStatus` — queries the status of a capture. */
  packetCapturesGetStatus(
    params: PacketCapturePathParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.send("POST", `${CAPTURE}/queryStatus`, params, undefined, options);
  }

  /** `POST /.../packetCaptures/{packetCaptureName}/stop` — stops a packet capture session. */
  packetCapturesStop(params: PacketCapturePathParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", `${CAPTURE}/stop`, params, undefined, options);
  }

  /** `POST /.../queryFlowLogStatus` — queries flow log and traffic analytics status. */
  networkWatchersGetFlowLogStatus(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.send("POST", `${WATCHER}/queryFlowLogStatus`, params, params.body, options);
  }

  /** `POST /.../queryTroubleshootResult` — gets the last completed troubleshooting result. */
  networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.send("POST", `${WATCHER}/queryTroubleshootResult`, params, params.body, options);
  }

  /** `POST /.../securityGroupView` — gets the configured and effective security group rules. */
  networkWatchersGetVMSecurityRules(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.send("POST", `${WATCHER}/securityGroupView`, params, params.body, options);
  }

  /** `POST /.../topology` — gets the current network topology by resource group. */
  networkWatchersGetTopology(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<Topology> {
    return this.send("POST", `${WATCHER}/topology`, params, params.body, options);
  }

  /** `POST /.../troubleshoot` — initiates troubleshooting on a specified resource. */
  networkWatchersGetTroubleshooting(
    params: NetworkWatcherPathParams & { readonly body: Record<string, unknown> },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.send("POST", `${WATCHER}/troubleshoot`, params, params.body, options);
  }

  private send<T>(
    method: string,
    template: string,
    params: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, OrchidClient.expandPath(template, params), body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.token)}`);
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
        const parsed = parse(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE.has(response.status) || attempt >= this.retries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        await sleep(this.pause(response, attempt));
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retries) {
          throw error;
        }
        await sleep(this.delay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private pause(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.delay * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
