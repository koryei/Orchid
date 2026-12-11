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
  /**
   * Asynchronous bearer-token source (for example an OAuth refresh).
   * Concurrent requests share a single in-flight refresh.
   */
  getAccessToken?: () => Promise<string>;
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
const MAX_BODY_DEPTH = 32;
const MAX_BODY_CHARS = 1_048_576;
const MAX_ERROR_DETAIL = 200;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UNSAFE_PATH_VALUE = /^[A-Za-z][A-Za-z0-9+.-]*:|^\/\/|(?:^|[\\/])\.\.(?:[\\/]|$)|%2e|%2f|%5c|%00|[\\\u0000-\u001f\u007f]/i;
const DOT_SEGMENT = /(?:^|\/)\.\.(?:\/|$)/;

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(name: string, value: string): string {
  if (UNSAFE_PATH_VALUE.test(value)) {
    throw new Error(`Path traversal or control character blocked in parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function assertSafePayload(value: unknown, depth: number): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body exceeds maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution key blocked in request body: ${key}`);
    }
    assertSafePayload(record[key], depth + 1);
  }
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
  private readonly getAccessToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly secrets = new Set<string>();
  private tokenPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    if (this.accessToken !== undefined) {
      this.secrets.add(this.accessToken);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: object = {}, query: Record<string, ParamValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseParsed = new URL(base);
    if (baseParsed.protocol !== "https:" && baseParsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseParsed.protocol}`);
    }
    if (baseParsed.username !== "" || baseParsed.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const values = toParamRecord(params);
    const resolved = relative.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = values[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathValue(name, String(value));
    });
    if (DOT_SEGMENT.test(resolved)) {
      throw new Error("Path traversal blocked in resolved path");
    }
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseParsed.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key blocked in query: ${key}`);
      }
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

  /** Resolve the bearer token, sharing one in-flight OAuth refresh between callers. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.getAccessToken === undefined) {
      return undefined;
    }
    if (this.tokenPromise === null) {
      this.tokenPromise = this.getAccessToken()
        .then((token) => {
          this.secrets.add(token);
          return token;
        })
        .finally(() => {
          this.tokenPromise = null;
        });
    }
    return this.tokenPromise;
  }

  /** Strip known secrets from any message before it can reach logs or callers. */
  private redact(message: string): string {
    let out = message;
    for (const secret of this.secrets) {
      if (secret.length > 0) {
        out = out.split(secret).join("[REDACTED]");
      }
    }
    return out;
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
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          assertSafePayload(body, 0);
          payload = JSON.stringify(body);
          if (payload.length > MAX_BODY_CHARS) {
            throw new Error("Request body exceeds maximum size");
          }
          headers.set("Content-Type", "application/json");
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
        throw new ApiError(
          this.errorMessage(`HTTP ${response.status} for ${method} ${path}`, parsed),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(this.redact(message));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Compose an error message with a redacted, truncated server detail. */
  private errorMessage(prefix: string, parsed: unknown): string {
    let detail = "";
    if (typeof parsed === "string") {
      detail = parsed;
    } else if (parsed !== undefined && parsed !== null) {
      try {
        detail = JSON.stringify(parsed) ?? "";
      } catch {
        detail = "";
      }
    }
    const safe = this.redact(detail).slice(0, MAX_ERROR_DETAIL);
    return safe.length > 0 ? `${prefix}: ${safe}` : prefix;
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
