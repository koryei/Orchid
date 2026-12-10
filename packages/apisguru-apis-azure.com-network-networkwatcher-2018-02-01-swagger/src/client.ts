/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_WATCHERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CONNECTION_MONITORS = `${WATCHER}/connectionMonitors`;
const CONNECTION_MONITOR = `${CONNECTION_MONITORS}/{connectionMonitorName}`;
const PACKET_CAPTURES = `${WATCHER}/packetCaptures`;
const PACKET_CAPTURE = `${PACKET_CAPTURES}/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_WATCHERS, operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHER}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHER}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: CONNECTION_MONITORS, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: CONNECTION_MONITOR, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: CONNECTION_MONITOR, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: CONNECTION_MONITOR, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: `${CONNECTION_MONITOR}/query`, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: `${CONNECTION_MONITOR}/start`, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: `${CONNECTION_MONITOR}/stop`, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: `${WATCHER}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHER}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: PACKET_CAPTURES, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: PACKET_CAPTURE, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: PACKET_CAPTURE, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: PACKET_CAPTURE, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${PACKET_CAPTURE}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${PACKET_CAPTURE}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHER}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${WATCHER}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${WATCHER}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHER}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHER}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export type JsonObject = { [key: string]: JsonValue };

/** Provisioning state of a Network Watcher resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Network watcher resource properties. */
export interface NetworkWatcherProperties {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: NetworkWatcherProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: NetworkWatcher[];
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

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters shared by every resource-group-scoped operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters shared by every Network Watcher-scoped operation. */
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
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed as JsonValue;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkWatchers`;
    return this.request<NetworkWatcherListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `GET .../networkWatchers` in a resource group. */
  async networkWatchersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      this.watchersPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  async networkWatchersDelete(
    params: WatcherParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "DELETE",
      this.watcherPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  async networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("GET", this.watcherPath(params), this.query(params), undefined, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` */
  async networkWatchersUpdateTags(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PATCH", this.watcherPath(params), this.query(params), body, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  async networkWatchersCreateOrUpdate(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>("PUT", this.watcherPath(params), this.query(params), body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList` */
  async networkWatchersListAvailableProviders(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("availableProvidersList", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport` */
  async networkWatchersGetAzureReachabilityReport(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("azureReachabilityReport", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog` */
  async networkWatchersSetFlowLogConfiguration(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("configureFlowLog", params, body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/connectionMonitors` */
  async connectionMonitorsList(params: WatcherParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `${this.watcherPath(params)}/connectionMonitors`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsDelete(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "DELETE",
      this.connectionMonitorPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsGet(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      this.connectionMonitorPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      this.connectionMonitorPath(params),
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` */
  async connectionMonitorsQuery(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.connectionMonitorPath(params)}/query`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` */
  async connectionMonitorsStart(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "POST",
      `${this.connectionMonitorPath(params)}/start`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` */
  async connectionMonitorsStop(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "POST",
      `${this.connectionMonitorPath(params)}/stop`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck` */
  async networkWatchersCheckConnectivity(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("connectivityCheck", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify` */
  async networkWatchersVerifyIpFlow(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("ipFlowVerify", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop` */
  async networkWatchersGetNextHop(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("nextHop", params, body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures` */
  async packetCapturesList(params: WatcherParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `${this.watcherPath(params)}/packetCaptures`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  async packetCapturesDelete(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "DELETE",
      this.packetCapturePath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  async packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      this.packetCapturePath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  async packetCapturesCreate(
    params: PacketCaptureParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      this.packetCapturePath(params),
      this.query(params),
      body,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `${this.packetCapturePath(params)}/queryStatus`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  async packetCapturesStop(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "POST",
      `${this.packetCapturePath(params)}/stop`,
      this.query(params),
      undefined,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus` */
  async networkWatchersGetFlowLogStatus(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("queryFlowLogStatus", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult` */
  async networkWatchersGetTroubleshootingResult(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("queryTroubleshootResult", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView` */
  async networkWatchersGetVmSecurityRules(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("securityGroupView", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology` */
  async networkWatchersGetTopology(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("topology", params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot` */
  async networkWatchersGetTroubleshooting(
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.action<JsonObject>("troubleshoot", params, body, options);
  }

  private query(params: SubscriptionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private watchersPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkWatchers"
    );
  }

  private watcherPath(params: WatcherParams): string {
    return `${this.watchersPath(params)}/${encodeSegment(params.networkWatcherName, "networkWatcherName")}`;
  }

  private connectionMonitorPath(params: ConnectionMonitorParams): string {
    return `${this.watcherPath(params)}/connectionMonitors/${encodeSegment(
      params.connectionMonitorName,
      "connectionMonitorName"
    )}`;
  }

  private packetCapturePath(params: PacketCaptureParams): string {
    return `${this.watcherPath(params)}/packetCaptures/${encodeSegment(
      params.packetCaptureName,
      "packetCaptureName"
    )}`;
  }

  private async action<T>(
    actionName: string,
    params: WatcherParams,
    body: JsonObject,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "POST",
      `${this.watcherPath(params)}/${actionName}`,
      this.query(params),
      body,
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
