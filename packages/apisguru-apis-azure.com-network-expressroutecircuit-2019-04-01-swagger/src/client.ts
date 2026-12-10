/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Arbitrary JSON object (Azure Resource Manager resource document). */
export type JsonObject = { [key: string]: unknown };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Record<string, string | number>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Azure list envelope (`value` plus optional `nextLink`). */
export interface ListResult<T> {
  readonly value?: T[];
  readonly nextLink?: string;
}

/** SKU of an express route circuit. */
export interface ExpressRouteCircuitSku {
  readonly name?: string;
  readonly tier?: string;
  readonly family?: string;
}

/** An express route circuit resource. */
export interface ExpressRouteCircuit {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: { [key: string]: string };
  readonly etag?: string;
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: JsonObject;
}

/** An express route circuit authorization resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** An express route circuit peering resource. */
export interface ExpressRouteCircuitPeering {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** An express route circuit connection resource. */
export interface ExpressRouteCircuitConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** A peer express route circuit connection resource. */
export interface PeerExpressRouteCircuitConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** An express route service provider resource. */
export interface ExpressRouteServiceProvider {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: { [key: string]: string };
  readonly properties?: JsonObject;
}

/** Traffic statistics of an express route circuit or peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const CIRCUIT = `${RG}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`;
const NETWORK = "/providers/Microsoft.Network";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB}${NETWORK}/expressRouteCircuits`, operationId: "ExpressRouteCircuits_ListAll" },
  {
    method: "GET",
    path: `${SUB}${NETWORK}/expressRouteServiceProviders`,
    operationId: "ExpressRouteServiceProviders_List",
  },
  { method: "GET", path: `${RG}${NETWORK}/expressRouteCircuits`, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: CIRCUIT, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: CIRCUIT, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: CIRCUIT, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: CIRCUIT, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CIRCUIT}/authorizations`,
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  {
    method: "DELETE",
    path: `${CIRCUIT}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT}/authorizations/{authorizationName}`,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  { method: "GET", path: `${CIRCUIT}/peerings`, operationId: "ExpressRouteCircuitPeerings_List" },
  {
    method: "DELETE",
    path: `${CIRCUIT}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT}/peerings/{peeringName}`,
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${CIRCUIT}/peerings/{peeringName}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "GET",
    path: `${CIRCUIT}/peerings/{peeringName}/connections`,
    operationId: "ExpressRouteCircuitConnections_List",
  },
  {
    method: "DELETE",
    path: `${CIRCUIT}/peerings/{peeringName}/connections/{connectionName}`,
    operationId: "ExpressRouteCircuitConnections_Delete",
  },
  {
    method: "GET",
    path: `${CIRCUIT}/peerings/{peeringName}/connections/{connectionName}`,
    operationId: "ExpressRouteCircuitConnections_Get",
  },
  {
    method: "PUT",
    path: `${CIRCUIT}/peerings/{peeringName}/connections/{connectionName}`,
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${CIRCUIT}/peerings/{peeringName}/peerConnections`,
    operationId: "PeerExpressRouteCircuitConnections_List",
  },
  {
    method: "GET",
    path: `${CIRCUIT}/peerings/{peeringName}/peerConnections/{connectionName}`,
    operationId: "PeerExpressRouteCircuitConnections_Get",
  },
  {
    method: "POST",
    path: `${CIRCUIT}/peerings/{peeringName}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${CIRCUIT}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  {
    method: "GET",
    path: `${CIRCUIT}/peerings/{peeringName}/stats`,
    operationId: "ExpressRouteCircuits_GetPeeringStats",
  },
  { method: "GET", path: `${CIRCUIT}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Parameters shared by every operation (subscription is optional when configured). */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for express route circuit operations. */
export interface CircuitParams extends ResourceGroupParams {
  circuitName: string;
}

/** Parameters for express route circuit authorization operations. */
export interface AuthorizationParams extends CircuitParams {
  authorizationName: string;
}

/** Parameters for express route circuit peering operations. */
export interface PeeringParams extends CircuitParams {
  peeringName: string;
}

/** Parameters for express route circuit connection operations. */
export interface ConnectionParams extends PeeringParams {
  connectionName: string;
}

/** Parameters for device-path scoped diagnostic operations. */
export interface DevicePathParams extends PeeringParams {
  devicePath: string;
}

/** Parameters for the tags patch operation. */
export interface UpdateTagsParams extends CircuitParams {
  tags?: { [key: string]: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query value (default `2019-04-01`). */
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
const OPTIONAL_PATH_KEYS = [
  "resourceGroupName",
  "circuitName",
  "authorizationName",
  "peeringName",
  "connectionName",
  "devicePath",
] as const;

function fillPath(path: string, params: PathParams): string {
  return path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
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
 * Typed client for the Azure Network ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000-1111" });
 * const circuits = await client.expressRouteCircuitsListAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`. */
  async expressRouteCircuitsListAll(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuit>> {
    return this.request("GET", `${SUB}${NETWORK}/expressRouteCircuits`, this.ids(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`. */
  async expressRouteServiceProvidersList(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteServiceProvider>> {
    return this.request("GET", `${SUB}${NETWORK}/expressRouteServiceProviders`, this.ids(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`. */
  async expressRouteCircuitsList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuit>> {
    return this.request("GET", `${RG}${NETWORK}/expressRouteCircuits`, this.ids(params), undefined, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsDelete(params: CircuitParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", CIRCUIT, this.ids(params), undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsGet(params: CircuitParams, options: RequestOptions = {}): Promise<ExpressRouteCircuit> {
    return this.request("GET", CIRCUIT, this.ids(params), undefined, options);
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    const body: JsonObject = { tags: params.tags ?? {} };
    return this.request("PATCH", CIRCUIT, this.ids(params), body, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}`. */
  async expressRouteCircuitsCreateOrUpdate(
    params: CircuitParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.request("PUT", CIRCUIT, this.ids(params), body, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations`. */
  async expressRouteCircuitAuthorizationsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuitAuthorization>> {
    return this.request("GET", `${CIRCUIT}/authorizations`, this.ids(params), undefined, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsDelete(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      `${CIRCUIT}/authorizations/{authorizationName}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsGet(
    params: AuthorizationParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request(
      "GET",
      `${CIRCUIT}/authorizations/{authorizationName}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`. */
  async expressRouteCircuitAuthorizationsCreateOrUpdate(
    params: AuthorizationParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.request(
      "PUT",
      `${CIRCUIT}/authorizations/{authorizationName}`,
      this.ids(params),
      body,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings`. */
  async expressRouteCircuitPeeringsList(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuitPeering>> {
    return this.request("GET", `${CIRCUIT}/peerings`, this.ids(params), undefined, options);
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}/peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsDelete(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", `${CIRCUIT}/peerings/{peeringName}`, this.ids(params), undefined, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsGet(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request("GET", `${CIRCUIT}/peerings/{peeringName}`, this.ids(params), undefined, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}/peerings/{peeringName}`. */
  async expressRouteCircuitPeeringsCreateOrUpdate(
    params: PeeringParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.request("PUT", `${CIRCUIT}/peerings/{peeringName}`, this.ids(params), body, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}`. */
  async expressRouteCircuitsListArpTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      `${CIRCUIT}/peerings/{peeringName}/arpTables/{devicePath}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/connections`. */
  async expressRouteCircuitConnectionsList(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuitConnection>> {
    return this.request(
      "GET",
      `${CIRCUIT}/peerings/{peeringName}/connections`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}/connections/{connectionName}`. */
  async expressRouteCircuitConnectionsDelete(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      `${CIRCUIT}/peerings/{peeringName}/connections/{connectionName}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/connections/{connectionName}`. */
  async expressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request(
      "GET",
      `${CIRCUIT}/peerings/{peeringName}/connections/{connectionName}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}/connections/{connectionName}`. */
  async expressRouteCircuitConnectionsCreateOrUpdate(
    params: ConnectionParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitConnection> {
    return this.request(
      "PUT",
      `${CIRCUIT}/peerings/{peeringName}/connections/{connectionName}`,
      this.ids(params),
      body,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/peerConnections`. */
  async peerExpressRouteCircuitConnectionsList(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ListResult<PeerExpressRouteCircuitConnection>> {
    return this.request(
      "GET",
      `${CIRCUIT}/peerings/{peeringName}/peerConnections`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/peerConnections/{connectionName}`. */
  async peerExpressRouteCircuitConnectionsGet(
    params: ConnectionParams,
    options: RequestOptions = {}
  ): Promise<PeerExpressRouteCircuitConnection> {
    return this.request(
      "GET",
      `${CIRCUIT}/peerings/{peeringName}/peerConnections/{connectionName}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}`. */
  async expressRouteCircuitsListRoutesTable(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      `${CIRCUIT}/peerings/{peeringName}/routeTables/{devicePath}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}`. */
  async expressRouteCircuitsListRoutesTableSummary(
    params: DevicePathParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      `${CIRCUIT}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}/stats`. */
  async expressRouteCircuitsGetPeeringStats(
    params: PeeringParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request(
      "GET",
      `${CIRCUIT}/peerings/{peeringName}/stats`,
      this.ids(params),
      undefined,
      options
    );
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats`. */
  async expressRouteCircuitsGetStats(
    params: CircuitParams,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.request("GET", `${CIRCUIT}/stats`, this.ids(params), undefined, options);
  }

  private ids(params: {
    subscriptionId?: string;
    resourceGroupName?: string;
    circuitName?: string;
    authorizationName?: string;
    peeringName?: string;
    connectionName?: string;
    devicePath?: string;
  }): PathParams {
    const out: PathParams = {};
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId !== undefined) {
      out.subscriptionId = subscriptionId;
    }
    for (const key of OPTIONAL_PATH_KEYS) {
      const value = params[key];
      if (value !== undefined) {
        out[key] = value;
      }
    }
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    params: PathParams,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(path, params), { "api-version": this.apiVersion });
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
