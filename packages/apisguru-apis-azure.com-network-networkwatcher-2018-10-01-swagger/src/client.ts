/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Primitive JSON values. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON object. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** HTTP verbs supported by the SDK. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Network Watcher OpenAPI document. */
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

/** A network watcher resource. */
export interface NetworkWatcher {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: JsonObject;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link NetworkWatcherClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Path parameters that identify a resource hierarchy. */
type PathParams = Readonly<Record<string, string>>;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: JsonObject;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Network Watcher management API.
 *
 * @example
 * const client = new NetworkWatcherClient({ token: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll("sub-id");
 */
export class NetworkWatcherClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by subscription. */
  async networkWatchersListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.call<NetworkWatcherListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      { subscriptionId },
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by resource group. */
  async networkWatchersList(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.call<NetworkWatcherListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      { resourceGroupName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` - deletes the specified network watcher resource. */
  async networkWatchersDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}` - gets the specified network watcher by resource group. */
  async networkWatchersGet(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call<NetworkWatcher>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` - updates network watcher tags. */
  async networkWatchersUpdateTags(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call<NetworkWatcher>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` - creates or updates a network watcher. */
  async networkWatchersCreateOrUpdate(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call<NetworkWatcher>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../availableProvidersList` - lists all available internet service providers for a region. */
  async networkWatchersListAvailableProviders(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../azureReachabilityReport` - gets the relative latency score for internet service providers. */
  async networkWatchersGetAzureReachabilityReport(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../configureFlowLog` - configures flow log and traffic analytics on a resource. */
  async networkWatchersSetFlowLogConfiguration(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `GET .../connectionMonitors` - lists all connection monitors for the specified network watcher. */
  async connectionMonitorsList(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` - deletes the specified connection monitor. */
  async connectionMonitorsDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
      { resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` - gets a connection monitor by name. */
  async connectionMonitorsGet(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
      { resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` - creates or updates a connection monitor. */
  async connectionMonitorsCreateOrUpdate(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
      { resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` - queries recent connection states. */
  async connectionMonitorsQuery(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query",
      { resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` - starts the specified connection monitor. */
  async connectionMonitorsStart(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start",
      { resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` - stops the specified connection monitor. */
  async connectionMonitorsStop(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop",
      { resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `POST .../connectivityCheck` - verifies a direct TCP connection to an endpoint. */
  async networkWatchersCheckConnectivity(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../ipFlowVerify` - verifies IP flow from a VM against the configured NSG rules. */
  async networkWatchersVerifyIpFlow(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../networkConfigurationDiagnostic` - gets the network configuration diagnostic. */
  async networkWatchersGetNetworkConfigurationDiagnostic(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../nextHop` - gets the next hop from the specified VM. */
  async networkWatchersGetNextHop(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `GET .../packetCaptures` - lists all packet capture sessions within a resource group. */
  async packetCapturesList(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` - deletes the specified packet capture session. */
  async packetCapturesDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}` - gets a packet capture session by name. */
  async packetCapturesGet(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` - creates and starts a packet capture on a VM. */
  async packetCapturesCreate(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` - queries the status of a packet capture session. */
  async packetCapturesGetStatus(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus",
      { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` - stops a packet capture session. */
  async packetCapturesStop(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop",
      { resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId },
      { signal: options.signal }
    );
  }

  /** `POST .../queryFlowLogStatus` - queries status of flow log on a resource. */
  async networkWatchersGetFlowLogStatus(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../queryTroubleshootResult` - gets the last completed troubleshooting result. */
  async networkWatchersGetTroubleshootingResult(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../securityGroupView` - gets configured and effective security group rules on a VM. */
  async networkWatchersGetVmSecurityRules(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../topology` - gets the current network topology by resource group. */
  async networkWatchersGetTopology(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `POST .../troubleshoot` - initiates troubleshooting on a specified resource. */
  async networkWatchersGetTroubleshooting(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot",
      { resourceGroupName, networkWatcherName, subscriptionId },
      { body, signal: options.signal }
    );
  }

  private async call<T>(
    method: HttpMethod,
    template: string,
    pathParams: PathParams,
    options: SendOptions = {}
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: HttpMethod, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
