/**
 * Zero-dependency TypeScript SDK for the Azure Network route tables API
 * (`apisguru-apis-azure.com-network-routetable-2015-06-15-swagger`).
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
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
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
