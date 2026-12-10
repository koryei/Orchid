/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const PROVIDERS = "/providers/Microsoft.Network";
const ALL_CIRCUITS = `${SUBSCRIPTIONS}${PROVIDERS}/expressRouteCircuits`;
const SERVICE_PROVIDERS = `${SUBSCRIPTIONS}${PROVIDERS}/expressRouteServiceProviders`;
const CIRCUITS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}${PROVIDERS}/expressRouteCircuits`;
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTIONS = `${PEERING}/connections`;
const CONNECTION = `${CONNECTIONS}/{connectionName}`;
const PEER_CONNECTIONS = `${PEERING}/peerConnections`;
const PEER_CONNECTION = `${PEER_CONNECTIONS}/{connectionName}`;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly hasBody: boolean;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: ALL_CIRCUITS,
    operationId: "ExpressRouteCircuits_ListAll",
    summary: "Gets all the express route circuits in a subscription.",
    hasBody: false,
  },
  {
    method: "GET",
    path: SERVICE_PROVIDERS,
    operationId: "ExpressRouteServiceProviders_List",
    summary: "Gets all the available express route service providers.",
    hasBody: false,
  },
  {
    method: "GET",
    path: CIRCUITS,
    operationId: "ExpressRouteCircuits_List",
    summary: "Gets all the express route circuits in a resource group.",
    hasBody: false,
  },
  {
    method: "DELETE",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_Delete",
    summary: "Deletes the specified express route circuit.",
    hasBody: false,
  },
  {
    method: "GET",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_Get",
    summary: "Gets information about the specified express route circuit.",
    hasBody: false,
  },
  {
    method: "PATCH",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_UpdateTags",
    summary: "Updates an express route circuit tags.",
    hasBody: true,
  },
  {
    method: "PUT",
    path: CIRCUIT,
    operationId: "ExpressRouteCircuits_CreateOrUpdate",
    summary: "Creates or updates an express route circuit.",
    hasBody: true,
  },
  {
    method: "GET",
    path: AUTHORIZATIONS,
    operationId: "ExpressRouteCircuitAuthorizations_List",
    summary: "Gets all authorizations in an express route circuit.",
    hasBody: false,
  },
  {
    method: "DELETE",
    path: AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
    summary: "Deletes the specified authorization from the specified express route circuit.",
    hasBody: false,
  },
  {
    method: "GET",
    path: AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_Get",
    summary: "Gets the specified authorization from the specified express route circuit.",
    hasBody: false,
  },
  {
    method: "PUT",
    path: AUTHORIZATION,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
    summary: "Creates or updates an authorization in the specified express route circuit.",
    hasBody: true,
  },
  {
    method: "GET",
    path: PEERINGS,
    operationId: "ExpressRouteCircuitPeerings_List",
    summary: "Gets all peerings in a specified express route circuit.",
    hasBody: false,
  },
  {
    method: "DELETE",
    path: PEERING,
    operationId: "ExpressRouteCircuitPeerings_Delete",
    summary: "Deletes the specified peering from the specified express route circuit.",
    hasBody: false,
  },
  {
    method: "GET",
    path: PEERING,
    operationId: "ExpressRouteCircuitPeerings_Get",
    summary: "Gets the specified peering for the express route circuit.",
    hasBody: false,
  },
  {
    method: "PUT",
    path: PEERING,
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
    summary: "Creates or updates a peering in the specified express route circuits.",
    hasBody: true,
  },
  {
    method: "POST",
    path: `${PEERING}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
    summary: "Gets the currently advertised ARP table associated with the express route circuit.",
    hasBody: false,
  },
  {
    method: "GET",
    path: CONNECTIONS,
    operationId: "ExpressRouteCircuitConnections_List",
    summary: "Gets all global reach connections associated with a private peering in a circuit.",
    hasBody: false,
  },
  {
    method: "DELETE",
    path: CONNECTION,
    operationId: "ExpressRouteCircuitConnections_Delete",
    summary: "Deletes the specified Express Route Circuit Connection from the express route circuit.",
    hasBody: false,
  },
  {
    method: "GET",
    path: CONNECTION,
    operationId: "ExpressRouteCircuitConnections_Get",
    summary: "Gets the specified Express Route Circuit Connection from the express route circuit.",
    hasBody: false,
  },
  {
    method: "PUT",
    path: CONNECTION,
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
    summary: "Creates or updates a Express Route Circuit Connection in the express route circuits.",
    hasBody: true,
  },
  {
    method: "GET",
    path: PEER_CONNECTIONS,
    operationId: "PeerExpressRouteCircuitConnections_List",
    summary: "Gets all global reach peer connections associated with a private peering.",
    hasBody: false,
  },
  {
    method: "GET",
    path: PEER_CONNECTION,
    operationId: "PeerExpressRouteCircuitConnections_Get",
    summary: "Gets the specified Peer Express Route Circuit Connection from the circuit.",
    hasBody: false,
  },
  {
    method: "POST",
    path: `${PEERING}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
    summary: "Gets the currently advertised routes table associated with the express route circuit.",
    hasBody: false,
  },
  {
    method: "POST",
    path: `${PEERING}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
    summary: "Gets the currently advertised routes table summary associated with the circuit.",
    hasBody: false,
  },
  {
    method: "GET",
    path: `${PEERING}/stats`,
    operationId: "ExpressRouteCircuits_GetPeeringStats",
    summary: "Gets all stats from an express route circuit in a resource group.",
    hasBody: false,
  },
  {
    method: "GET",
    path: `${CIRCUIT}/stats`,
    operationId: "ExpressRouteCircuits_GetStats",
    summary: "Gets all the stats from an express route circuit in a resource group.",
    hasBody: false,
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope returned by most operations. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: Record<string, unknown>;
  readonly properties?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** Paged list envelope returned by the list operations. */
export interface ResourceList {
  readonly value?: readonly Resource[];
  readonly nextLink?: string;
}

/** Body accepted by the tags PATCH operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Path parameters scoped to a subscription. */
export interface SubscriptionPath {
  subscriptionId: string;
}

/** Path parameters scoped to a resource group. */
export interface GroupPath extends SubscriptionPath {
  resourceGroupName: string;
}

/** Path parameters identifying one express route circuit. */
export interface CircuitPath extends GroupPath {
  circuitName: string;
}

/** Path parameters identifying one circuit authorization. */
export interface AuthorizationPath extends CircuitPath {
  authorizationName: string;
}

/** Path parameters identifying one circuit peering. */
export interface PeeringPath extends CircuitPath {
  peeringName: string;
}

/** Path parameters identifying one circuit connection. */
export interface ConnectionPath extends PeeringPath {
  connectionName: string;
}

/** Path parameters identifying one peering device. */
export interface DevicePath extends PeeringPath {
  devicePath: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version query value (default `2018-12-01`). */
  apiVersion?: string;
  /** Bearer token, or a provider invoked before every request. */
  token?: string | (() => string | Promise<string>);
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
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2018-12-01";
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
 * Typed client for the Azure Network ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ token: () => process.env.AZURE_TOKEN ?? "" });
 * const circuits = await client.listAllCircuits({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: ClientOptions["token"];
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

  /** Build a same-origin URL for a known endpoint path, expanding `{name}` placeholders. */
  buildUrl(path: string, params: Record<string, string> = {}, query?: Record<string, QueryValue>): URL {
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path template: ${resolved}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch any OpenAPI operation by method, path template, and path parameters. */
  async request<T>(
    method: string,
    path: string,
    params: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, params, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const bearer = typeof this.token === "function" ? await this.token() : this.token;
        if (bearer) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  listAllCircuits(p: SubscriptionPath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("GET", ALL_CIRCUITS, { subscriptionId: p.subscriptionId }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  listServiceProviders(p: SubscriptionPath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("GET", SERVICE_PROVIDERS, { subscriptionId: p.subscriptionId }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  listCircuits(p: GroupPath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("GET", CIRCUITS, { ...p }, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}` */
  getCircuit(p: CircuitPath, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", CIRCUIT, { ...p }, options);
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` */
  createOrUpdateCircuit(p: CircuitPath, body: Resource, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("PUT", CIRCUIT, { ...p }, { ...options, body });
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` */
  updateCircuitTags(p: CircuitPath, body: TagsObject, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("PATCH", CIRCUIT, { ...p }, { ...options, body });
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  deleteCircuit(p: CircuitPath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CIRCUIT, { ...p }, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  listAuthorizations(p: CircuitPath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("GET", AUTHORIZATIONS, { ...p }, options);
  }

  /** `GET .../authorizations/{authorizationName}` */
  getAuthorization(p: AuthorizationPath, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", AUTHORIZATION, { ...p }, options);
  }

  /** `PUT .../authorizations/{authorizationName}` */
  createOrUpdateAuthorization(
    p: AuthorizationPath,
    body: Resource,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("PUT", AUTHORIZATION, { ...p }, { ...options, body });
  }

  /** `DELETE .../authorizations/{authorizationName}` */
  deleteAuthorization(p: AuthorizationPath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", AUTHORIZATION, { ...p }, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  listPeerings(p: CircuitPath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("GET", PEERINGS, { ...p }, options);
  }

  /** `GET .../peerings/{peeringName}` */
  getPeering(p: PeeringPath, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", PEERING, { ...p }, options);
  }

  /** `PUT .../peerings/{peeringName}` */
  createOrUpdatePeering(p: PeeringPath, body: Resource, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("PUT", PEERING, { ...p }, { ...options, body });
  }

  /** `DELETE .../peerings/{peeringName}` */
  deletePeering(p: PeeringPath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", PEERING, { ...p }, options);
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  listArpTable(p: DevicePath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("POST", `${PEERING}/arpTables/{devicePath}`, { ...p }, options);
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  listRoutesTable(p: DevicePath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("POST", `${PEERING}/routeTables/{devicePath}`, { ...p }, options);
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  listRoutesTableSummary(p: DevicePath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("POST", `${PEERING}/routeTablesSummary/{devicePath}`, { ...p }, options);
  }

  /** `GET .../peerings/{peeringName}/stats` */
  getPeeringStats(p: PeeringPath, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", `${PEERING}/stats`, { ...p }, options);
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  getCircuitStats(p: CircuitPath, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", `${CIRCUIT}/stats`, { ...p }, options);
  }

  /** `GET .../peerings/{peeringName}/connections` */
  listConnections(p: PeeringPath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("GET", CONNECTIONS, { ...p }, options);
  }

  /** `GET .../connections/{connectionName}` */
  getConnection(p: ConnectionPath, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", CONNECTION, { ...p }, options);
  }

  /** `PUT .../connections/{connectionName}` */
  createOrUpdateConnection(
    p: ConnectionPath,
    body: Resource,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("PUT", CONNECTION, { ...p }, { ...options, body });
  }

  /** `DELETE .../connections/{connectionName}` */
  deleteConnection(p: ConnectionPath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CONNECTION, { ...p }, options);
  }

  /** `GET .../peerings/{peeringName}/peerConnections` */
  listPeerConnections(p: PeeringPath, options: RequestOptions = {}): Promise<ResourceList> {
    return this.request<ResourceList>("GET", PEER_CONNECTIONS, { ...p }, options);
  }

  /** `GET .../peerConnections/{connectionName}` */
  getPeerConnection(p: ConnectionPath, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", PEER_CONNECTION, { ...p }, options);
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
