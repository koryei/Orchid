/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher Resource
 * Provider (`apisguru-apis-azure.com-network-networkwatcher-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const WATCHERS = `${RG}/providers/Microsoft.Network/networkWatchers`;
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const MONITORS = `${WATCHER}/connectionMonitors`;
const MONITOR = `${MONITORS}/{connectionMonitorName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB}/providers/Microsoft.Network/networkWatchers`, operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHER}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHER}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: MONITORS, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: MONITOR, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: MONITOR, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: MONITOR, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: `${MONITOR}/query`, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: `${MONITOR}/start`, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: `${MONITOR}/stop`, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: `${WATCHER}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  {
    method: "POST",
    path: `${WATCHER}/networkConfigurationDiagnostic`,
    operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
  },
  { method: "POST", path: `${WATCHER}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: CAPTURES, operationId: "PacketCaptures_List" },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object as returned by the Azure Resource Manager. */
export type Json = Record<string, unknown>;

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

/** Parameters for operations scoped to a subscription only. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters for operations scoped to a network watcher. */
export interface WatcherParams extends SubscriptionParams {
  resourceGroupName: string;
  networkWatcherName: string;
}

/** Parameters for connection monitor operations. */
export interface MonitorParams extends WatcherParams {
  connectionMonitorName: string;
}

/** Parameters for packet capture operations. */
export interface CaptureParams extends WatcherParams {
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
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(path: string, values: Record<string, string | undefined>): string {
  return path.replace(/\{([A-Za-z]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure Network Watcher Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const watchers = await client.networkWatchersList({ subscriptionId, resourceGroupName });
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
  networkWatchersListAll(params: SubscriptionParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("GET", `${SUB}/providers/Microsoft.Network/networkWatchers`, params, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  networkWatchersList(params: WatcherParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("GET", WATCHERS, params, undefined, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  networkWatchersCreateOrUpdate(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("PUT", WATCHER, params, body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("GET", WATCHER, params, undefined, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}`. */
  networkWatchersUpdateTags(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("PATCH", WATCHER, params, body, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}`. */
  networkWatchersDelete(params: WatcherParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("DELETE", WATCHER, params, undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList`. */
  networkWatchersListAvailableProviders(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/availableProvidersList`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport`. */
  networkWatchersGetAzureReachabilityReport(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/azureReachabilityReport`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog`. */
  networkWatchersSetFlowLogConfiguration(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/configureFlowLog`, params, body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/connectionMonitors`. */
  connectionMonitorsList(params: WatcherParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("GET", MONITORS, params, undefined, options);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}`. */
  connectionMonitorsCreateOrUpdate(
    params: MonitorParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("PUT", MONITOR, params, body, options);
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}`. */
  connectionMonitorsGet(params: MonitorParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("GET", MONITOR, params, undefined, options);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}`. */
  connectionMonitorsDelete(params: MonitorParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("DELETE", MONITOR, params, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query`. */
  connectionMonitorsQuery(params: MonitorParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("POST", `${MONITOR}/query`, params, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start`. */
  connectionMonitorsStart(params: MonitorParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("POST", `${MONITOR}/start`, params, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop`. */
  connectionMonitorsStop(params: MonitorParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("POST", `${MONITOR}/stop`, params, undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck`. */
  networkWatchersCheckConnectivity(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/connectivityCheck`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify`. */
  networkWatchersVerifyIPFlow(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/ipFlowVerify`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`. */
  networkWatchersGetNetworkConfigurationDiagnostic(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/networkConfigurationDiagnostic`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop`. */
  networkWatchersGetNextHop(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/nextHop`, params, body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures`. */
  packetCapturesList(params: WatcherParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("GET", CAPTURES, params, undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  packetCapturesCreate(
    params: CaptureParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("PUT", CAPTURE, params, body, options);
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  packetCapturesGet(params: CaptureParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("GET", CAPTURE, params, undefined, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}`. */
  packetCapturesDelete(params: CaptureParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("DELETE", CAPTURE, params, undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  packetCapturesGetStatus(params: CaptureParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("POST", `${CAPTURE}/queryStatus`, params, undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop`. */
  packetCapturesStop(params: CaptureParams, options: RequestOptions = {}): Promise<Json | undefined> {
    return this.send("POST", `${CAPTURE}/stop`, params, undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus`. */
  networkWatchersGetFlowLogStatus(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/queryFlowLogStatus`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult`. */
  networkWatchersGetTroubleshootingResult(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/queryTroubleshootResult`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView`. */
  networkWatchersGetVMSecurityRules(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/securityGroupView`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology`. */
  networkWatchersGetTopology(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/topology`, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot`. */
  networkWatchersGetTroubleshooting(
    params: WatcherParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<Json | undefined> {
    return this.send("POST", `${WATCHER}/troubleshoot`, params, body, options);
  }

  private send(
    method: string,
    template: string,
    params: SubscriptionParams,
    body: unknown,
    options: RequestOptions
  ): Promise<Json | undefined> {
    const scope = params as WatcherParams & MonitorParams & CaptureParams;
    const path = fillPath(template, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      networkWatcherName: scope.networkWatcherName,
      connectionMonitorName: scope.connectionMonitorName,
      packetCaptureName: scope.packetCaptureName,
    });
    const query: Record<string, QueryValue> = {
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    return this.request<Json>(method, path, query, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T | undefined> {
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
          return parsed as T | undefined;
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
