/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Tables &
 * Routes Resource Provider
 * (`apisguru-apis-azure.com-network-routetable-2017-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The package is consumed by the matching semantic MCP server in `./mcp`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROUTE_TABLES_SEGMENT = "/providers/Microsoft.Network/routeTables";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}${ROUTE_TABLES_SEGMENT}`,
    operationId: "RouteTables_ListAll",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}`,
    operationId: "RouteTables_List",
  },
  {
    method: "DELETE",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}/{routeTableName}`,
    operationId: "RouteTables_Delete",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}/{routeTableName}`,
    operationId: "RouteTables_Get",
  },
  {
    method: "PUT",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}/{routeTableName}`,
    operationId: "RouteTables_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}/{routeTableName}/routes`,
    operationId: "Routes_List",
  },
  {
    method: "DELETE",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}/{routeTableName}/routes/{routeName}`,
    operationId: "Routes_Delete",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}/{routeTableName}/routes/{routeName}`,
    operationId: "Routes_Get",
  },
  {
    method: "PUT",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ROUTE_TABLES_SEGMENT}/{routeTableName}/routes/{routeName}`,
    operationId: "Routes_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of Azure hop a packet should be sent to. */
export type RouteNextHopType =
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "Internet"
  | "VirtualAppliance"
  | "None";

/** A resource tag dictionary. */
export type TagsObject = Readonly<Record<string, string>>;

/** Common Azure resource envelope fields. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: TagsObject;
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
export interface Route extends AzureResource {
  readonly etag?: string;
  readonly properties?: RoutePropertiesFormat;
}

/** Route table resource properties. */
export interface RouteTablePropertiesFormat {
  readonly provisioningState?: string;
  readonly routes?: readonly Route[];
  readonly subnets?: readonly AzureResource[];
}

/** Route table resource. */
export interface RouteTable extends AzureResource {
  readonly etag?: string;
  readonly properties?: RouteTablePropertiesFormat;
}

/** Response for the ListRoute API service call. */
export interface RouteListResult {
  readonly nextLink?: string;
  readonly value?: readonly Route[];
}

/** Response for the ListRouteTable API service call. */
export interface RouteTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteTable[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Options accepted by subscription-wide route table listing. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped route table operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by single route table operations. */
export interface RouteTableParams extends ResourceGroupParams {
  routeTableName: string;
}

/** Options accepted by single route operations. */
export interface RouteParams extends RouteTableParams {
  routeName: string;
}

/** Options accepted by `RouteTables_Get` (adds the `$expand` query parameter). */
export interface RouteTableGetParams extends RouteTableParams {
  expand?: string;
}

/** Options accepted by the route table create-or-update operation. */
export interface RouteTablePutParams extends RouteTableParams {
  body: RouteTable;
}

/** Options accepted by the route create-or-update operation. */
export interface RoutePutParams extends RouteParams {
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
const DEFAULT_API_VERSION = "2017-08-01";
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
 * Typed client for the Azure Network Route Tables & Routes Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const tables = await client.routeTablesListAll({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables` */
  async routeTablesListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      `${this.subscriptionPath(params)}${ROUTE_TABLES_SEGMENT}`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables` */
  async routeTablesList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      this.routeTablesPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}` */
  async routeTablesDelete(
    params: RouteTableParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.routeTablePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}` */
  async routeTablesGet(
    params: RouteTableGetParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "GET",
      this.routeTablePath(params),
      { ...this.versionQuery(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}` */
  async routeTablesCreateOrUpdate(
    params: RouteTablePutParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PUT",
      this.routeTablePath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}/routes` */
  async routesList(params: RouteTableParams, options: RequestOptions = {}): Promise<RouteListResult> {
    return this.request<RouteListResult>(
      "GET",
      `${this.routeTablePath(params)}/routes`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesDelete(params: RouteParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.routePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesGet(params: RouteParams, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>(
      "GET",
      this.routePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesCreateOrUpdate(params: RoutePutParams, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>(
      "PUT",
      this.routePath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private subscriptionPath(params: SubscriptionParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}`;
  }

  private routeTablesPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      ROUTE_TABLES_SEGMENT
    );
  }

  private routeTablePath(params: RouteTableParams): string {
    return `${this.routeTablesPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}`;
  }

  private routePath(params: RouteParams): string {
    return `${this.routeTablePath(params)}/routes/${encodeSegment(params.routeName, "routeName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
