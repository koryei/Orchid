/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-routetable-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const SUBSCRIPTION_ROUTE_TABLES = `${SUBSCRIPTION}/providers/Microsoft.Network/routeTables`;
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const ROUTE_TABLES = `${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables`;
const ROUTE_TABLE = `${ROUTE_TABLES}/{routeTableName}`;
const ROUTES = `${ROUTE_TABLE}/routes`;
const ROUTE = `${ROUTES}/{routeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_ROUTE_TABLES, operationId: "RouteTables_ListAll" },
  { method: "GET", path: ROUTE_TABLES, operationId: "RouteTables_List" },
  { method: "DELETE", path: ROUTE_TABLE, operationId: "RouteTables_Delete" },
  { method: "GET", path: ROUTE_TABLE, operationId: "RouteTables_Get" },
  { method: "PATCH", path: ROUTE_TABLE, operationId: "RouteTables_UpdateTags" },
  { method: "PUT", path: ROUTE_TABLE, operationId: "RouteTables_CreateOrUpdate" },
  { method: "GET", path: ROUTES, operationId: "Routes_List" },
  { method: "DELETE", path: ROUTE, operationId: "Routes_Delete" },
  { method: "GET", path: ROUTE, operationId: "Routes_Get" },
  { method: "PUT", path: ROUTE, operationId: "Routes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure hop type of a route. */
export type RouteNextHopType =
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "Internet"
  | "VirtualAppliance"
  | "None";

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
  disableBgpRoutePropagation?: boolean;
  provisioningState?: string;
  routes?: Route[];
}

/** Route table resource. */
export interface RouteTable {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: RouteTableProperties;
}

/** Response for the list route table calls. */
export interface RouteTableListResult {
  value?: RouteTable[];
  nextLink?: string;
}

/** Response for the list route calls. */
export interface RouteListResult {
  value?: Route[];
  nextLink?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Path parameters identifying a subscription. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Path parameters identifying a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Path parameters identifying a route table. */
export interface RouteTableScope extends ResourceGroupScope {
  routeTableName: string;
}

/** Path parameters identifying a route. */
export interface RouteScope extends RouteTableScope {
  routeName: string;
}

/** Optional API version override for every call. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Query parameters accepted by `RouteTables_Get`. */
export interface GetRouteTableParams extends RouteTableScope, ApiVersionParam {
  expand?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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
 * Typed client for the Azure Network Management route table API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const tables = await client.listRouteTables({ subscriptionId: "sub", resourceGroupName: "rg1" });
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Expand `{name}` placeholders with URL-encoded path parameters. */
  expandPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(PATH_PARAM, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET` all route tables in a subscription. */
  async listAllRouteTables(
    params: SubscriptionScope & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      SUBSCRIPTION_ROUTE_TABLES,
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET` all route tables in a resource group. */
  async listRouteTables(
    params: ResourceGroupScope & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      ROUTE_TABLES,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET` a single route table. */
  async getRouteTable(params: GetRouteTableParams, options: RequestOptions = {}): Promise<RouteTable> {
    return this.request<RouteTable>(
      "GET",
      ROUTE_TABLE,
      this.scope(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      options
    );
  }

  /** `PUT` create or update a route table. */
  async createOrUpdateRouteTable(
    params: RouteTableScope & ApiVersionParam,
    body: RouteTable,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PUT",
      ROUTE_TABLE,
      this.scope(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `PATCH` update the tags of a route table. */
  async updateRouteTableTags(
    params: RouteTableScope & ApiVersionParam,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PATCH",
      ROUTE_TABLE,
      this.scope(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `DELETE` a route table. */
  async deleteRouteTable(
    params: RouteTableScope & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      ROUTE_TABLE,
      this.scope(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET` all routes in a route table. */
  async listRoutes(
    params: RouteTableScope & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<RouteListResult> {
    return this.request<RouteListResult>(
      "GET",
      ROUTES,
      this.scope(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET` a single route. */
  async getRoute(params: RouteScope & ApiVersionParam, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>(
      "GET",
      ROUTE,
      this.routeScope(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `PUT` create or update a route. */
  async createOrUpdateRoute(
    params: RouteScope & ApiVersionParam,
    body: Route,
    options: RequestOptions = {}
  ): Promise<Route> {
    return this.request<Route>(
      "PUT",
      ROUTE,
      this.routeScope(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `DELETE` a route. */
  async deleteRoute(params: RouteScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      ROUTE,
      this.routeScope(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private scope(params: RouteTableScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeTableName: params.routeTableName,
    };
  }

  private routeScope(params: RouteScope): Record<string, string> {
    return { ...this.scope(params), routeName: params.routeName };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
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
