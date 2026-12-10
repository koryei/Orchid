/**
 * Zero-dependency TypeScript SDK for the Azure Network RouteTable API
 * (`apisguru-apis-azure.com-network-routetable-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROUTE_TABLES_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE = `${ROUTE_TABLES}/{routeTableName}`;
const ROUTES = `${ROUTE_TABLE}/routes`;
const ROUTE = `${ROUTES}/{routeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ROUTE_TABLES_SUB, operationId: "RouteTables_ListAll" },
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

/** Next hop types accepted by a route. */
export type RouteNextHopType =
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "Internet"
  | "VirtualAppliance"
  | "None";

/** Common Azure resource header fields. */
export interface ResourceIdentity {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
}

/** Route resource properties. */
export interface RoutePropertiesFormat {
  addressPrefix?: string;
  nextHopType: RouteNextHopType;
  nextHopIpAddress?: string;
  provisioningState?: string;
}

/** Route resource. */
export interface Route extends ResourceIdentity {
  properties?: RoutePropertiesFormat;
}

/** Subnet reference embedded in a route table. */
export interface SubnetReference {
  id?: string;
  name?: string;
}

/** Route table resource properties. */
export interface RouteTablePropertiesFormat {
  routes?: Route[];
  subnets?: SubnetReference[];
  disableBgpRoutePropagation?: boolean;
  provisioningState?: string;
}

/** Route table resource. */
export interface RouteTable extends ResourceIdentity {
  properties?: RouteTablePropertiesFormat;
}

/** Paginated route table collection. */
export interface RouteTableListResult {
  value?: RouteTable[];
  nextLink?: string;
}

/** Paginated route collection. */
export interface RouteListResult {
  value?: Route[];
  nextLink?: string;
}

/** Tags payload for PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Path parameters shared by every route table operation. */
export interface RouteTablePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  routeTableName: string;
}

/** Subscription + resource group pair for collection-level calls. */
export interface CollectionPathParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters shared by every route operation. */
export interface RoutePathParams extends RouteTablePathParams {
  routeName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query parameter (default `2018-06-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
const DEFAULT_API_VERSION = "2018-06-01";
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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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

function pathParams(source: object): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure Network RouteTable API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables` */
  routeTablesListAll(
    params: { subscriptionId: string },
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      fillPath(ROUTE_TABLES_SUB, pathParams(params)),
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables` */
  routeTablesList(
    params: CollectionPathParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      fillPath(ROUTE_TABLES, pathParams(params)),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}` */
  routeTablesDelete(params: RouteTablePathParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(ROUTE_TABLE, pathParams(params)), {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}` */
  routeTablesGet(
    params: RouteTablePathParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "GET",
      fillPath(ROUTE_TABLE, pathParams(params)),
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}` */
  routeTablesUpdateTags(
    params: RouteTablePathParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>("PATCH", fillPath(ROUTE_TABLE, pathParams(params)), {}, params.body, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}` */
  routeTablesCreateOrUpdate(
    params: RouteTablePathParams & { body: RouteTable },
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>("PUT", fillPath(ROUTE_TABLE, pathParams(params)), {}, params.body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes` */
  routesList(params: RouteTablePathParams, options: RequestOptions = {}): Promise<RouteListResult> {
    return this.request<RouteListResult>("GET", fillPath(ROUTES, pathParams(params)), {}, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}` */
  routesDelete(params: RoutePathParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(ROUTE, pathParams(params)), {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}` */
  routesGet(params: RoutePathParams, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>("GET", fillPath(ROUTE, pathParams(params)), {}, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}` */
  routesCreateOrUpdate(params: RoutePathParams & { body: Route }, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>("PUT", fillPath(ROUTE, pathParams(params)), {}, params.body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.accessToken) {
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
