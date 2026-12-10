/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (route tables & routes, `apisguru-apis-azure.com-network-routetable-2019-06-01-swagger`).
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
    operationId: "RouteTables_UpdateTags",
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

/** Path parameters shared by every route-table operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters identifying a route table inside a resource group. */
export interface RouteTableParams extends SubscriptionParams {
  resourceGroupName: string;
  routeTableName: string;
}

/** Path parameters identifying a single route inside a route table. */
export interface RouteParams extends RouteTableParams {
  routeName: string;
}

/** Query parameters accepted by `RouteTables_Get`. */
export interface GetRouteTableParams extends RouteTableParams {
  /** Expands referenced resources. */
  expand?: string;
}

/** Hop type of a route. */
export type RouteNextHopType =
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "Internet"
  | "VirtualAppliance"
  | "None";

/** Properties of a route. */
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

/** Properties of a route table. */
export interface RouteTableProperties {
  disableBgpRoutePropagation?: boolean;
  provisioningState?: string;
  routes?: readonly Route[];
  subnets?: readonly unknown[];
}

/** Route table resource. */
export interface RouteTable {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: RouteTableProperties;
}

/** Response of the route table list operations. */
export interface RouteTableListResult {
  value?: readonly RouteTable[];
  nextLink?: string;
}

/** Response of the route list operation. */
export interface RouteListResult {
  value?: readonly Route[];
  nextLink?: string;
}

/** Tags-only payload used by `RouteTables_UpdateTags`. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Azure Active Directory bearer token (OAuth2 `user_impersonation`). */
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

/** Accepted status codes for a single operation. */
type OkStatuses = readonly number[];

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
const DEFAULT_API_VERSION = "2019-06-01";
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

function required(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

function segment(value: string, name: string): string {
  const raw = required(value, name);
  const decoded = decodeURIComponent(raw);
  if (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..") || /[\r\n]/.test(decoded)) {
    throw new Error(`Invalid path parameter ${name}: ${raw}`);
  }
  return encodeURIComponent(decoded);
}

/**
 * Typed client for the Azure Network Management API (route tables and routes).
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const tables = await client.routeTablesListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables` */
  async routeTablesListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/routeTables`;
    return this.request<RouteTableListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      [200],
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables` */
  async routeTablesList(
    params: RouteTableParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    const path = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Network/routeTables`;
    return this.request<RouteTableListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      [200],
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}` */
  async routeTablesDelete(params: RouteTableParams, options: RequestOptions = {}): Promise<void> {
    const path = this.routeTablePath(params);
    await this.request<undefined>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      [200, 202, 204],
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}` */
  async routeTablesGet(params: GetRouteTableParams, options: RequestOptions = {}): Promise<RouteTable> {
    const path = this.routeTablePath(params);
    return this.request<RouteTable>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      [200],
      options
    );
  }

  /** `PATCH .../routeTables/{routeTableName}` */
  async routeTablesUpdateTags(
    params: RouteTableParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    const path = this.routeTablePath(params);
    return this.request<RouteTable>(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      [200],
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}` */
  async routeTablesCreateOrUpdate(
    params: RouteTableParams & { body: RouteTable },
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    const path = this.routeTablePath(params);
    return this.request<RouteTable>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      [200, 201],
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}/routes` */
  async routesList(params: RouteTableParams, options: RequestOptions = {}): Promise<RouteListResult> {
    const path = `${this.routeTablePath(params)}/routes`;
    return this.request<RouteListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      [200],
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesDelete(params: RouteParams, options: RequestOptions = {}): Promise<void> {
    const path = this.routePath(params);
    await this.request<undefined>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      [200, 202, 204],
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesGet(params: RouteParams, options: RequestOptions = {}): Promise<Route> {
    const path = this.routePath(params);
    return this.request<Route>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      [200],
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesCreateOrUpdate(
    params: RouteParams & { body: Route },
    options: RequestOptions = {}
  ): Promise<Route> {
    const path = this.routePath(params);
    return this.request<Route>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      [200, 201],
      options
    );
  }

  private routeTablePath(params: RouteTableParams): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Network/routeTables/${segment(params.routeTableName, "routeTableName")}`;
  }

  private routePath(params: RouteParams): string {
    return `${this.routeTablePath(params)}/routes/${segment(params.routeName, "routeName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    okStatuses: OkStatuses,
    options: RequestOptions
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (okStatuses.includes(response.status)) {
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
