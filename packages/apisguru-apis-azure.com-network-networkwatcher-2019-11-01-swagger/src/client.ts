/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers", operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList", operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport", operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog", operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors", operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", operationId: "ConnectionMonitors_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", operationId: "ConnectionMonitors_UpdateTags" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query", operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start", operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop", operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck", operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs", operationId: "FlowLogs_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}", operationId: "FlowLogs_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}", operationId: "FlowLogs_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}", operationId: "FlowLogs_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify", operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic", operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop", operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures", operationId: "PacketCaptures_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", operationId: "PacketCaptures_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", operationId: "PacketCaptures_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", operationId: "PacketCaptures_Create" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus", operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop", operationId: "PacketCaptures_Stop" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus", operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult", operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView", operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology", operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot", operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Generic JSON payload exchanged with the Azure Resource Manager API. */
export type JsonValue = unknown;

/** Common Azure resource shape returned by the Network Watcher API. */
export interface NetworkWatcherResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: JsonValue;
}

/** Response for ListNetworkWatchers API service call. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcherResource[];
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly JsonValue[];
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly JsonValue[];
}

/** List of flow logs. */
export interface FlowLogListResult {
  readonly nextLink?: string;
  readonly value?: readonly JsonValue[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2019-11-01`. */
  apiVersion?: string;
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

/** Parameters shared by every operation of the document. */
export interface BaseParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Client API version (defaults to the client apiVersion). */
  apiVersion?: string;
}

/** Parameters identifying a network watcher inside a resource group. */
export interface NetworkWatcherParams extends BaseParams {
  resourceGroupName: string;
  networkWatcherName: string;
}

/** Parameters identifying a connection monitor. */
export interface ConnectionMonitorParams extends NetworkWatcherParams {
  connectionMonitorName: string;
}

/** Parameters identifying a flow log. */
export interface FlowLogParams extends NetworkWatcherParams {
  flowLogName: string;
}

/** Parameters identifying a packet capture session. */
export interface PacketCaptureParams extends NetworkWatcherParams {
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
const DEFAULT_API_VERSION = "2019-11-01";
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

function toParamRecord(params: object | undefined): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  if (params === undefined) {
    return out;
  }
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub-1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
  buildUrl(path: string, params: object = {}, query: Record<string, ParamValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const values = toParamRecord(params);
    const resolved = relative.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = values[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  networkWatchersListAll(params: BaseParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", params, this.versionQuery(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  networkWatchersList(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers", params, this.versionQuery(params), undefined, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  networkWatchersDelete(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, this.versionQuery(params), undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  networkWatchersGet(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<NetworkWatcherResource> {
    return this.request<NetworkWatcherResource>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, this.versionQuery(params), undefined, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` */
  networkWatchersUpdateTags(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<NetworkWatcherResource> {
    return this.request<NetworkWatcherResource>("PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, this.versionQuery(params), body, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  networkWatchersCreateOrUpdate(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<NetworkWatcherResource> {
    return this.request<NetworkWatcherResource>("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, this.versionQuery(params), body, options);
  }

  /** `POST .../availableProvidersList` */
  networkWatchersListAvailableProviders(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList", params, this.versionQuery(params), body, options);
  }

  /** `POST .../azureReachabilityReport` */
  networkWatchersGetAzureReachabilityReport(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport", params, this.versionQuery(params), body, options);
  }

  /** `POST .../configureFlowLog` */
  networkWatchersSetFlowLogConfiguration(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog", params, this.versionQuery(params), body, options);
  }

  /** `GET .../connectionMonitors` */
  connectionMonitorsList(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<ConnectionMonitorListResult> {
    return this.request<ConnectionMonitorListResult>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors", params, this.versionQuery(params), undefined, options);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsDelete(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", params, this.versionQuery(params), undefined, options);
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsGet(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", params, this.versionQuery(params), undefined, options);
  }

  /** `PATCH .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsUpdateTags(params: ConnectionMonitorParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", params, this.versionQuery(params), body, options);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` */
  connectionMonitorsCreateOrUpdate(params: ConnectionMonitorParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", params, this.versionQuery(params), body, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` */
  connectionMonitorsQuery(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query", params, this.versionQuery(params), undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` */
  connectionMonitorsStart(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start", params, this.versionQuery(params), undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` */
  connectionMonitorsStop(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop", params, this.versionQuery(params), undefined, options);
  }

  /** `POST .../connectivityCheck` */
  networkWatchersCheckConnectivity(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck", params, this.versionQuery(params), body, options);
  }

  /** `GET .../flowLogs` */
  flowLogsList(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<FlowLogListResult> {
    return this.request<FlowLogListResult>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs", params, this.versionQuery(params), undefined, options);
  }

  /** `DELETE .../flowLogs/{flowLogName}` */
  flowLogsDelete(params: FlowLogParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}", params, this.versionQuery(params), undefined, options);
  }

  /** `GET .../flowLogs/{flowLogName}` */
  flowLogsGet(params: FlowLogParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}", params, this.versionQuery(params), undefined, options);
  }

  /** `PUT .../flowLogs/{flowLogName}` */
  flowLogsCreateOrUpdate(params: FlowLogParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}", params, this.versionQuery(params), body, options);
  }

  /** `POST .../ipFlowVerify` */
  networkWatchersVerifyIPFlow(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify", params, this.versionQuery(params), body, options);
  }

  /** `POST .../networkConfigurationDiagnostic` */
  networkWatchersGetNetworkConfigurationDiagnostic(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic", params, this.versionQuery(params), body, options);
  }

  /** `POST .../nextHop` */
  networkWatchersGetNextHop(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop", params, this.versionQuery(params), body, options);
  }

  /** `GET .../packetCaptures` */
  packetCapturesList(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures", params, this.versionQuery(params), undefined, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", params, this.versionQuery(params), undefined, options);
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", params, this.versionQuery(params), undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  packetCapturesCreate(params: PacketCaptureParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", params, this.versionQuery(params), body, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  packetCapturesGetStatus(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus", params, this.versionQuery(params), undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop", params, this.versionQuery(params), undefined, options);
  }

  /** `POST .../queryFlowLogStatus` */
  networkWatchersGetFlowLogStatus(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus", params, this.versionQuery(params), body, options);
  }

  /** `POST .../queryTroubleshootResult` */
  networkWatchersGetTroubleshootingResult(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult", params, this.versionQuery(params), body, options);
  }

  /** `POST .../securityGroupView` */
  networkWatchersGetVMSecurityRules(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView", params, this.versionQuery(params), body, options);
  }

  /** `POST .../topology` */
  networkWatchersGetTopology(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology", params, this.versionQuery(params), body, options);
  }

  /** `POST .../troubleshoot` */
  networkWatchersGetTroubleshooting(params: NetworkWatcherParams, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot", params, this.versionQuery(params), body, options);
  }

  private versionQuery(params: BaseParams): Record<string, ParamValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async request<T>(
    method: string,
    path: string,
    params: object,
    query: Record<string, ParamValue>,
    body: JsonValue,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, params, query);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
