/**
 * Zero-dependency TypeScript SDK for the Azure Network route table and route
 * resource provider (`apisguru-apis-azure.com-network-routetable-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_ROUTE_TABLES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE = `${ROUTE_TABLE_COLLECTION}/{routeTableName}`;
const ROUTE_COLLECTION = `${ROUTE_TABLE}/routes`;
const ROUTE = `${ROUTE_COLLECTION}/{routeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_ROUTE_TABLES, operationId: "RouteTables_ListAll" },
  { method: "GET", path: ROUTE_TABLE_COLLECTION, operationId: "RouteTables_List" },
  { method: "DELETE", path: ROUTE_TABLE, operationId: "RouteTables_Delete" },
  { method: "GET", path: ROUTE_TABLE, operationId: "RouteTables_Get" },
  { method: "PATCH", path: ROUTE_TABLE, operationId: "RouteTables_UpdateTags" },
  { method: "PUT", path: ROUTE_TABLE, operationId: "RouteTables_CreateOrUpdate" },
  { method: "GET", path: ROUTE_COLLECTION, operationId: "Routes_List" },
  { method: "DELETE", path: ROUTE, operationId: "Routes_Delete" },
  { method: "GET", path: ROUTE, operationId: "Routes_Get" },
  { method: "PUT", path: ROUTE, operationId: "Routes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of Azure hop the packet should be sent to. */
export type RouteNextHopType = "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Resource tags. */
export type ResourceTags = Record<string, string>;

/** Properties of a route. */
export interface RoutePropertiesFormat {
  /** The destination CIDR to which the route applies. */
  readonly addressPrefix?: string;
  /** The IP address packets should be forwarded to (VirtualAppliance next hop only). */
  readonly nextHopIpAddress?: string;
  /** The type of Azure hop the packet should be sent to. */
  readonly nextHopType: RouteNextHopType;
  /** The provisioning state of the resource: Updating, Deleting or Failed. */
  readonly provisioningState?: string;
}

/** Route resource. */
export interface Route extends SubResource {
  /** A unique read-only string that changes whenever the resource is updated. */
  readonly etag?: string;
  /** The name of the resource that is unique within a resource group. */
  readonly name?: string;
  /** Route resource properties. */
  readonly properties?: RoutePropertiesFormat;
}

/** Response for the ListRoute API service call. */
export interface RouteListResult {
  /** The URL to get the next set of results. */
  readonly nextLink?: string;
  /** Gets a list of routes in a resource group. */
  readonly value?: readonly Route[];
}

/** Properties of a route table. */
export interface RouteTablePropertiesFormat {
  /** Whether to disable the routes learned by BGP on that route table. True means disable. */
  readonly disableBgpRoutePropagation?: boolean;
  /** The provisioning state of the resource: Updating, Deleting or Failed. */
  readonly provisioningState?: string;
  /** Collection of routes contained within a route table. */
  readonly routes?: readonly Route[];
  /** A collection of references to subnets. */
  readonly subnets?: readonly SubResource[];
}

/** Route table resource. */
export interface RouteTable extends SubResource {
  /** Gets a unique read-only string that changes whenever the resource is updated. */
  readonly etag?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: ResourceTags;
  /** Resource type. */
  readonly type?: string;
  /** Route table properties. */
  readonly properties?: RouteTablePropertiesFormat;
}

/** Response for the ListRouteTable API service call. */
export interface RouteTableListResult {
  /** The URL to get the next set of results. */
  readonly nextLink?: string;
  /** Gets a list of route tables in a resource group. */
  readonly value?: readonly RouteTable[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  /** Resource tags. */
  readonly tags?: ResourceTags;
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

/** Path/query parameters shared by every operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters addressing a resource group scoped collection. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing a single route table. */
export interface RouteTableParams extends ResourceGroupParams {
  routeTableName: string;
}

/** Parameters for `RouteTables_Get`, which also accepts `$expand`. */
export interface RouteTableGetParams extends RouteTableParams {
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters addressing a single route. */
export interface RouteParams extends RouteTableParams {
  routeName: string;
}

/** Parameters for `RouteTables_UpdateTags`. */
export interface RouteTableUpdateTagsParams extends RouteTableParams {
  body: TagsObject;
}

/** Parameters for `RouteTables_CreateOrUpdate`. */
export interface RouteTableCreateOrUpdateParams extends RouteTableParams {
  body: RouteTable;
}

/** Parameters for `Routes_CreateOrUpdate`. */
export interface RouteCreateOrUpdateParams extends RouteParams {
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
const DEFAULT_API_VERSION = "2018-01-01";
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
 * Typed client for the Azure Network route tables and routes API.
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

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The path must be root-relative: absolute URLs and protocol-relative paths
   * are rejected so a caller-supplied path can never redirect the request to a
   * foreign host (SSRF guard).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("://") || path.includes("\\")) {
      throw new Error(`Invalid endpoint path (must be root-relative): ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin || url.hostname !== new URL(base).hostname) {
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
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/routeTables";
    return this.request<RouteTableListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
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
      this.routeTableCollectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}` */
  async routeTablesDelete(
    params: RouteTableParams,
    options: RequestOptions = {}
  ): Promise<RouteTable | undefined> {
    return this.request<RouteTable | undefined>(
      "DELETE",
      this.routeTablePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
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
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../routeTables/{routeTableName}` */
  async routeTablesUpdateTags(
    params: RouteTableUpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PATCH",
      this.routeTablePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}` */
  async routeTablesCreateOrUpdate(
    params: RouteTableCreateOrUpdateParams,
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

  /** `GET .../routeTables/{routeTableName}/routes` */
  async routesList(params: RouteTableParams, options: RequestOptions = {}): Promise<RouteListResult> {
    return this.request<RouteListResult>(
      "GET",
      this.routeCollectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesDelete(params: RouteParams, options: RequestOptions = {}): Promise<Route | undefined> {
    return this.request<Route | undefined>(
      "DELETE",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesGet(params: RouteParams, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>(
      "GET",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}/routes/{routeName}` */
  async routesCreateOrUpdate(
    params: RouteCreateOrUpdateParams,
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

  private routeTableCollectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/routeTables"
    );
  }

  private routeTablePath(params: RouteTableParams): string {
    return `${this.routeTableCollectionPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}`;
  }

  private routeCollectionPath(params: RouteTableParams): string {
    return `${this.routeTablePath(params)}/routes`;
  }

  private routePath(params: RouteParams): string {
    return `${this.routeCollectionPath(params)}/${encodeSegment(params.routeName, "routeName")}`;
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
