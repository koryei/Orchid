/**
 * Zero-dependency TypeScript SDK for the Azure Network RouteTables API
 * (`apisguru-apis-azure.com-network-routetable-2016-12-01-swagger`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables", operationId: "RouteTables_ListAll" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables", operationId: "RouteTables_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}", operationId: "RouteTables_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}", operationId: "RouteTables_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}", operationId: "RouteTables_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes", operationId: "Routes_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}", operationId: "Routes_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}", operationId: "Routes_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}", operationId: "Routes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of Azure hop the packet should be sent to. */
export type RouteNextHopType = "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";

/** Properties of a route resource. */
export interface RouteProperties {
  addressPrefix?: string;
  nextHopIpAddress?: string;
  nextHopType: RouteNextHopType;
  provisioningState?: string;
}

/** Route resource. */
export interface Route {
  id?: string;
  name?: string;
  etag?: string;
  properties?: RouteProperties;
}

/** Properties of a route table resource. */
export interface RouteTableProperties {
  provisioningState?: string;
  routes?: Route[];
  subnets?: { id?: string; name?: string }[];
}

/** Route table resource. */
export interface RouteTable {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: RouteTableProperties;
}

/** Response for the ListRouteTable API service call. */
export interface RouteTableListResult {
  value?: RouteTable[];
  nextLink?: string;
}

/** Response for the ListRoute API service call. */
export interface RouteListResult {
  value?: Route[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used for the `subscriptionId` path parameter. */
  subscriptionId?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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

const ROUTE_TABLES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTES = `${ROUTE_TABLES}/{routeTableName}/routes`;

/**
 * Typed client for the Azure Network RouteTables API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const tables = await client.listRouteTables("my-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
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

  private subscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (value.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return encodeSegment(value);
  }

  /** `GET` route tables across the whole subscription. */
  async listAllRouteTables(subscriptionId?: string, options: RequestOptions = {}): Promise<RouteTableListResult> {
    return this.request("GET", `/subscriptions/${this.subscription(subscriptionId)}/providers/Microsoft.Network/routeTables`, {}, options);
  }

  /** `GET` route tables in a resource group. */
  async listRouteTables(resourceGroupName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<RouteTableListResult> {
    return this.request("GET", `${ROUTE_TABLES.replace("{subscriptionId}", this.subscription(subscriptionId)).replace("{resourceGroupName}", encodeSegment(resourceGroupName))}`, {}, options);
  }

  /** `GET` a single route table; `$expand` expands referenced resources. */
  async getRouteTable(resourceGroupName: string, routeTableName: string, expand?: string, subscriptionId?: string, options: RequestOptions = {}): Promise<RouteTable> {
    return this.request(
      "GET",
      `${this.routeTablePath(resourceGroupName, routeTableName, subscriptionId)}`,
      { $expand: expand },
      options
    );
  }

  /** `PUT` create or update a route table. */
  async createOrUpdateRouteTable(resourceGroupName: string, routeTableName: string, body: RouteTable, subscriptionId?: string, options: RequestOptions = {}): Promise<RouteTable> {
    return this.request("PUT", this.routeTablePath(resourceGroupName, routeTableName, subscriptionId), {}, options, body);
  }

  /** `DELETE` a route table. */
  async deleteRouteTable(resourceGroupName: string, routeTableName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", this.routeTablePath(resourceGroupName, routeTableName, subscriptionId), {}, options);
  }

  /** `GET` all routes of a route table. */
  async listRoutes(resourceGroupName: string, routeTableName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<RouteListResult> {
    return this.request("GET", this.routesPath(resourceGroupName, routeTableName, undefined, subscriptionId), {}, options);
  }

  /** `GET` a single route of a route table. */
  async getRoute(resourceGroupName: string, routeTableName: string, routeName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<Route> {
    return this.request("GET", this.routesPath(resourceGroupName, routeTableName, routeName, subscriptionId), {}, options);
  }

  /** `PUT` create or update a route in a route table. */
  async createOrUpdateRoute(resourceGroupName: string, routeTableName: string, routeName: string, body: Route, subscriptionId?: string, options: RequestOptions = {}): Promise<Route> {
    return this.request("PUT", this.routesPath(resourceGroupName, routeTableName, routeName, subscriptionId), {}, options, body);
  }

  /** `DELETE` a route from a route table. */
  async deleteRoute(resourceGroupName: string, routeTableName: string, routeName: string, subscriptionId?: string, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", this.routesPath(resourceGroupName, routeTableName, routeName, subscriptionId), {}, options);
  }

  private routeTablePath(resourceGroupName: string, routeTableName: string, subscriptionId?: string): string {
    return ROUTE_TABLES.replace("{subscriptionId}", this.subscription(subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(resourceGroupName)) + `/${encodeSegment(routeTableName)}`;
  }

  private routesPath(resourceGroupName: string, routeTableName: string, routeName: string | undefined, subscriptionId?: string): string {
    const base = `${ROUTES.replace("{subscriptionId}", this.subscription(subscriptionId)).replace("{resourceGroupName}", encodeSegment(resourceGroupName)).replace("{routeTableName}", encodeSegment(routeTableName))}`;
    return routeName === undefined ? base : `${base}/${encodeSegment(routeName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
