/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CAPTURES = `${WATCHERS}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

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
  { method: "DELETE", path: WATCHERS, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHERS, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHERS, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHERS}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHERS}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHERS}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "POST", path: `${WATCHERS}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHERS}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  {
    method: "POST",
    path: `${WATCHERS}/networkConfigurationDiagnostic`,
    operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
  },
  { method: "POST", path: `${WATCHERS}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: CAPTURES, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: CAPTURE, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: CAPTURE, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: CAPTURE, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${CAPTURE}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${CAPTURE}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHERS}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  {
    method: "POST",
    path: `${WATCHERS}/queryTroubleshootResult`,
    operationId: "NetworkWatchers_GetTroubleshootingResult",
  },
  { method: "POST", path: `${WATCHERS}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHERS}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHERS}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON document returned by Azure Resource Manager. */
export type Json = unknown;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2019-07-01`). */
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

/** Path parameters shared by every network-watcher scoped operation. */
export interface WatcherParams {
  subscriptionId: string;
  resourceGroupName: string;
  networkWatcherName: string;
  apiVersion?: string;
}

/** Path parameters for subscription-scoped listings. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for resource-group-scoped listings. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Path parameters for packet-capture scoped operations. */
export interface PacketCaptureParams extends WatcherParams {
  packetCaptureName: string;
}

/** Tags payload accepted by the PATCH operation. */
export interface TagsObject {
  tags?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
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
  networkWatchersListAll(params: SubscriptionParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkWatchers`, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  networkWatchersList(params: ResourceGroupParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", this.groupPath(params), { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", this.watcherPath(params), { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  networkWatchersCreateOrUpdate(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", this.watcherPath(params), { "api-version": params.apiVersion ?? this.apiVersion }, body, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}`. */
  networkWatchersUpdateTags(params: WatcherParams, body: TagsObject, options: RequestOptions = {}): Promise<Json> {
    return this.request("PATCH", this.watcherPath(params), { "api-version": params.apiVersion ?? this.apiVersion }, body, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}`. */
  networkWatchersDelete(params: WatcherParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", this.watcherPath(params), { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList`. */
  networkWatchersListAvailableProviders(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "availableProvidersList", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport`. */
  networkWatchersGetAzureReachabilityReport(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "azureReachabilityReport", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog`. */
  networkWatchersSetFlowLogConfiguration(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "configureFlowLog", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck`. */
  networkWatchersCheckConnectivity(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "connectivityCheck", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify`. */
  networkWatchersVerifyIpFlow(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "ipFlowVerify", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`. */
  networkWatchersGetNetworkConfigurationDiagnostic(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "networkConfigurationDiagnostic", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop`. */
  networkWatchersGetNextHop(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "nextHop", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus`. */
  networkWatchersGetFlowLogStatus(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "queryFlowLogStatus", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult`. */
  networkWatchersGetTroubleshootingResult(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "queryTroubleshootResult", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView`. */
  networkWatchersGetVmSecurityRules(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "securityGroupView", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology`. */
  networkWatchersGetTopology(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "topology", body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot`. */
  networkWatchersGetTroubleshooting(params: WatcherParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.action(params, "troubleshoot", body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures`. */
  packetCapturesList(params: WatcherParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", `${this.watcherPath(params)}/packetCaptures`, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", this.capturePath(params), { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  packetCapturesCreate(params: PacketCaptureParams, body: Json, options: RequestOptions = {}): Promise<Json> {
    return this.request("PUT", this.capturePath(params), { "api-version": params.apiVersion ?? this.apiVersion }, body, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}`. */
  packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("DELETE", this.capturePath(params), { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  packetCapturesGetStatus(params: PacketCaptureParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", `${this.capturePath(params)}/queryStatus`, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop`. */
  packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", `${this.capturePath(params)}/stop`, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  private groupPath(params: ResourceGroupParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.Network/networkWatchers`;
  }

  private watcherPath(params: WatcherParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.networkWatcherName, "networkWatcherName")}`;
  }

  private capturePath(params: PacketCaptureParams): string {
    return `${this.watcherPath(params)}/packetCaptures/${encodeSegment(params.packetCaptureName, "packetCaptureName")}`;
  }

  private action(params: WatcherParams, action: string, body: Json, options: RequestOptions): Promise<Json> {
    return this.request("POST", `${this.watcherPath(params)}/${action}`, { "api-version": params.apiVersion ?? this.apiVersion }, body, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Json> {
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
          return parsed;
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
