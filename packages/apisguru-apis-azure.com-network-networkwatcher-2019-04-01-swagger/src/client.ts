/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2019-04-01-swagger`).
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

/** JSON object with free-form keys, used for OpenAPI request/response bodies. */
export type JsonObject = Record<string, unknown>;

/** Path parameters shared by every operation of this API. */
export interface SubscriptionParams {
  /** The subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to `2019-04-01`. */
  apiVersion?: string;
}

/** Path parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Path parameters for operations scoped to a network watcher. */
export interface NetworkWatcherParams extends ResourceGroupParams {
  /** The name of the network watcher. */
  networkWatcherName: string;
}

/** Path parameters for operations scoped to a connection monitor. */
export interface ConnectionMonitorParams extends NetworkWatcherParams {
  /** The name of the connection monitor. */
  connectionMonitorName: string;
}

/** Path parameters for operations scoped to a packet capture session. */
export interface PacketCaptureParams extends NetworkWatcherParams {
  /** The name of the packet capture session. */
  packetCaptureName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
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
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid" });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, expanding `{param}` segments. */
  buildUrl(path: string, pathParams: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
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
  async networkWatchersListAll(params: SubscriptionParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers", params, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersList(params: ResourceGroupParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers", params, undefined, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  async networkWatchersDelete(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  async networkWatchersGet(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, undefined, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` */
  async networkWatchersUpdateTags(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PATCH", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, body, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  async networkWatchersCreateOrUpdate(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}", params, body, options);
  }

  /** `POST .../{networkWatcherName}/availableProvidersList` */
  async networkWatchersListAvailableProviders(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList", params, body, options);
  }

  /** `POST .../{networkWatcherName}/azureReachabilityReport` */
  async networkWatchersGetAzureReachabilityReport(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport", params, body, options);
  }

  /** `POST .../{networkWatcherName}/configureFlowLog` */
  async networkWatchersSetFlowLogConfiguration(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog", params, body, options);
  }

  /** `GET .../{networkWatcherName}/connectionMonitors` */
  async connectionMonitorsList(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors", params, undefined, options);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsDelete(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", params, undefined, options);
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsGet(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", params, undefined, options);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsCreateOrUpdate(params: ConnectionMonitorParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}", params, body, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` */
  async connectionMonitorsQuery(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query", params, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` */
  async connectionMonitorsStart(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start", params, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` */
  async connectionMonitorsStop(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop", params, undefined, options);
  }

  /** `POST .../{networkWatcherName}/connectivityCheck` */
  async networkWatchersCheckConnectivity(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck", params, body, options);
  }

  /** `POST .../{networkWatcherName}/ipFlowVerify` */
  async networkWatchersVerifyIPFlow(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify", params, body, options);
  }

  /** `POST .../{networkWatcherName}/networkConfigurationDiagnostic` */
  async networkWatchersGetNetworkConfigurationDiagnostic(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic", params, body, options);
  }

  /** `POST .../{networkWatcherName}/nextHop` */
  async networkWatchersGetNextHop(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop", params, body, options);
  }

  /** `GET .../{networkWatcherName}/packetCaptures` */
  async packetCapturesList(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures", params, undefined, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", params, undefined, options);
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  async packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", params, undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  async packetCapturesCreate(params: PacketCaptureParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}", params, body, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  async packetCapturesGetStatus(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus", params, undefined, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop", params, undefined, options);
  }

  /** `POST .../{networkWatcherName}/queryFlowLogStatus` */
  async networkWatchersGetFlowLogStatus(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus", params, body, options);
  }

  /** `POST .../{networkWatcherName}/queryTroubleshootResult` */
  async networkWatchersGetTroubleshootingResult(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult", params, body, options);
  }

  /** `POST .../{networkWatcherName}/securityGroupView` */
  async networkWatchersGetVMSecurityRules(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView", params, body, options);
  }

  /** `POST .../{networkWatcherName}/topology` */
  async networkWatchersGetTopology(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology", params, body, options);
  }

  /** `POST .../{networkWatcherName}/troubleshoot` */
  async networkWatchersGetTroubleshooting(params: NetworkWatcherParams, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot", params, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    params: SubscriptionParams,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const pathParams: Record<string, string> = { subscriptionId: params.subscriptionId };
    const group = (params as ResourceGroupParams).resourceGroupName;
    if (group !== undefined) {
      pathParams.resourceGroupName = group;
    }
    const watcher = (params as NetworkWatcherParams).networkWatcherName;
    if (watcher !== undefined) {
      pathParams.networkWatcherName = watcher;
    }
    const monitor = (params as ConnectionMonitorParams).connectionMonitorName;
    if (monitor !== undefined) {
      pathParams.connectionMonitorName = monitor;
    }
    const capture = (params as PacketCaptureParams).packetCaptureName;
    if (capture !== undefined) {
      pathParams.packetCaptureName = capture;
    }
    const url = this.buildUrl(path, pathParams, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
