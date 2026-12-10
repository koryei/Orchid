/**
 * Zero-dependency TypeScript SDK for the Azure Network route tables API
 * (`apisguru-apis-azure.com-network-routetable-2015-06-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hot paths are allocation conscious: the base URL is parsed once, header sets
 * are compiled once, and resolved URLs are memoised per client (path first, then
 * query signature) so repeated calls against the same endpoint cost a lookup.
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
    operationId: "RouteTables_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
    operationId: "RouteTables_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
    operationId: "RouteTables_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
    operationId: "RouteTables_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
    operationId: "RouteTables_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
    operationId: "Routes_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
    operationId: "Routes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
    operationId: "Routes_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
    operationId: "Routes_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Allowed next hop types of a route. */
export type RouteNextHopType =
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "Internet"
  | "VirtualAppliance"
  | "None";

/** Base resource fields shared by every Azure resource. */
export interface BaseResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Properties of a route. */
export interface RoutePropertiesFormat {
  readonly addressPrefix?: string;
  readonly nextHopIpAddress?: string;
  readonly nextHopType: RouteNextHopType;
  readonly provisioningState?: string;
}

/** Route resource. */
export interface Route extends BaseResource {
  readonly etag?: string;
  readonly properties?: RoutePropertiesFormat;
}

/** Pageable list of routes. */
export interface RouteListResult {
  readonly nextLink?: string;
  readonly value?: readonly Route[];
}

/** Properties of a route table. */
export interface RouteTablePropertiesFormat {
  readonly provisioningState?: string;
  readonly routes?: readonly Route[];
  readonly subnets?: readonly BaseResource[];
}

/** Route table resource. */
export interface RouteTable extends BaseResource {
  readonly etag?: string;
  readonly properties?: RouteTablePropertiesFormat;
}

/** Pageable list of route tables. */
export interface RouteTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteTable[];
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
  /** Per-attempt timeout in milliseconds (default 15000, `0` disables it). */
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

/** Path parameters shared by every route table operation. */
export interface RouteTablePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  routeTableName: string;
}

/** Path parameters shared by every route operation. */
export interface RoutePathParams extends RouteTablePathParams {
  routeName: string;
}

/** Options accepted by `RouteTables_ListAll`. */
export interface RouteTablesListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `RouteTables_List`. */
export interface RouteTablesListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `RouteTables_Get`. */
export interface RouteTablesGetParams extends RouteTablePathParams {
  apiVersion?: string;
  expand?: string;
}

/** Options accepted by `RouteTables_CreateOrUpdate`. */
export interface RouteTablesCreateOrUpdateParams extends RouteTablePathParams {
  apiVersion?: string;
  body: RouteTable;
}

/** Options accepted by `RouteTables_Delete`. */
export interface RouteTablesDeleteParams extends RouteTablePathParams {
  apiVersion?: string;
}

/** Options accepted by `Routes_List`. */
export interface RoutesListParams extends RouteTablePathParams {
  apiVersion?: string;
}

/** Options accepted by `Routes_Get` and `Routes_Delete`. */
export interface RoutesGetParams extends RoutePathParams {
  apiVersion?: string;
}

/** Options accepted by `Routes_CreateOrUpdate`. */
export interface RoutesCreateOrUpdateParams extends RoutePathParams {
  apiVersion?: string;
  body: Route;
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
const DEFAULT_API_VERSION = "2015-06-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ACCEPT_HEADER = "Accept";
const CONTENT_TYPE_HEADER = "Content-Type";
const JSON_MEDIA_TYPE = "application/json";
const URL_CACHE_LIMIT = 1024;

/** One memoised query signature for a path. */
interface QueryVariant {
  readonly names: readonly string[];
  readonly values: readonly string[];
  readonly url: URL;
}

function normalizeBase(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function sanitizeHeaderValue(value: string): string {
  if (value.indexOf("\n") !== -1 || value.indexOf("\r") !== -1) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.indexOf("..") !== -1 || value.indexOf("/") !== -1 || value.indexOf("\\") !== -1) {
    throw new Error(`Unsafe path parameter: ${label}`);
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
 * Typed client for the Azure Network route tables API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const tables = await client.routeTablesList({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "rg-1",
 * });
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
  private readonly requestBase: string;
  private readonly baseOrigin: string;
  private readonly urlCache: Map<string, QueryVariant[]>;
  private variantCount = 0;
  private headersReady = false;
  private baseHeaders: Headers = new Headers();
  private jsonHeaders: Headers = new Headers();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.requestBase = normalizeBase(this.baseUrl);
    this.baseOrigin = new URL(this.requestBase).origin;
    this.urlCache = new Map<string, QueryVariant[]>();
  }

  /** Match a query object against a memoised variant without allocating strings. */
  private static matchVariant(
    variants: readonly QueryVariant[],
    names: readonly string[],
    values: readonly string[]
  ): URL | undefined {
    for (const variant of variants) {
      const variantNames = variant.names;
      if (variantNames.length !== names.length) {
        continue;
      }
      let matched = true;
      for (let i = 0; i < names.length; i += 1) {
        if (variantNames[i] !== names[i] || variant.values[i] !== values[i]) {
          matched = false;
          break;
        }
      }
      if (matched) {
        return variant.url;
      }
    }
    return undefined;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Results are memoised per client: the returned `URL` is shared and must be
   * treated as read-only by callers.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.charCodeAt(0) === 47 ? path : `/${path}`;

    const names: string[] = [];
    const values: string[] = [];
    if (query !== undefined) {
      for (const name in query) {
        const value = query[name];
        if (value === undefined || value === null || value === "") {
          continue;
        }
        names.push(name);
        values.push(String(value));
      }
    }

    const variants = this.urlCache.get(relative);
    if (variants !== undefined) {
      const hit = OrchidClient.matchVariant(variants, names, values);
      if (hit !== undefined) {
        return hit;
      }
    }

    const url = new URL(this.requestBase + relative);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i];
      const value = values[i];
      if (name !== undefined && value !== undefined) {
        url.searchParams.set(name, value);
      }
    }

    if (this.variantCount >= URL_CACHE_LIMIT) {
      this.urlCache.clear();
      this.variantCount = 0;
    }
    const variant: QueryVariant = { names, values, url };
    if (variants === undefined) {
      this.urlCache.set(relative, [variant]);
    } else {
      variants.push(variant);
    }
    this.variantCount += 1;
    return url;
  }

  private ensureHeaders(): void {
    if (this.headersReady) {
      return;
    }
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set(ACCEPT_HEADER, JSON_MEDIA_TYPE);
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    this.baseHeaders = headers;
    const jsonHeaders = new Headers(headers);
    jsonHeaders.set(CONTENT_TYPE_HEADER, JSON_MEDIA_TYPE);
    this.jsonHeaders = jsonHeaders;
    this.headersReady = true;
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private routeTablePath(params: RouteTablePathParams): string {
    return (
      `${this.subscriptionPath(params.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Network/routeTables/${encodeSegment(params.routeTableName, "routeTableName")}`
    );
  }

  private routePath(params: RoutePathParams): string {
    return `${this.routeTablePath(params)}/routes/${encodeSegment(params.routeName, "routeName")}`;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables`
   * — gets all route tables in a subscription.
   */
  async routeTablesListAll(
    params: RouteTablesListAllParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    const path = `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/routeTables`;
    return this.request<RouteTableListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables`
   * — gets all route tables in a resource group.
   */
  async routeTablesList(
    params: RouteTablesListParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    const path =
      `${this.subscriptionPath(params.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/routeTables";
    return this.request<RouteTableListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}`
   * — gets the specified route table.
   */
  async routeTablesGet(
    params: RouteTablesGetParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "GET",
      this.routeTablePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}`
   * — creates or updates a route table in a specified resource group.
   */
  async routeTablesCreateOrUpdate(
    params: RouteTablesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PUT",
      this.routeTablePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}`
   * — deletes the specified route table.
   */
  async routeTablesDelete(
    params: RouteTablesDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.routeTablePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes`
   * — gets all routes in a route table.
   */
  async routesList(params: RoutesListParams, options: RequestOptions = {}): Promise<RouteListResult> {
    return this.request<RouteListResult>(
      "GET",
      `${this.routeTablePath(params)}/routes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}`
   * — gets the specified route from a route table.
   */
  async routesGet(params: RoutesGetParams, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>(
      "GET",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}`
   * — creates or updates a route in the specified route table.
   */
  async routesCreateOrUpdate(
    params: RoutesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Route> {
    return this.request<Route>(
      "PUT",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}`
   * — deletes the specified route from a route table.
   */
  async routesDelete(params: RoutesGetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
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
    this.ensureHeaders();
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const headers = payload === undefined ? this.baseHeaders : this.jsonHeaders;
    const timeoutMs = this.timeoutMs;
    const callerSignal = options.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const forwardAbort = (): void => controller.abort();
      if (callerSignal !== undefined) {
        callerSignal.addEventListener("abort", forwardAbort, { once: true });
      }
      if (timeoutMs > 0) {
        timer = setTimeout(() => controller.abort(), timeoutMs);
      }
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
        if (callerSignal !== undefined) {
          callerSignal.removeEventListener("abort", forwardAbort);
        }
      }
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
