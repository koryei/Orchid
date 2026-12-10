/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Tables API
 * (`apisguru-apis-azure.com-network-routetable-2019-07-01-swagger`).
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
] as const;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a network resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The type of Azure hop a packet should be sent to. */
export type RouteNextHopType =
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "Internet"
  | "VirtualAppliance"
  | "None";

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Properties of a route. */
export interface RoutePropertiesFormat {
  readonly addressPrefix?: string;
  readonly nextHopIpAddress?: string;
  readonly nextHopType: RouteNextHopType;
  readonly provisioningState?: ProvisioningState;
}

/** Route resource. */
export interface Route {
  readonly id?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RoutePropertiesFormat;
}

/** Properties of a route table. */
export interface RouteTablePropertiesFormat {
  readonly disableBgpRoutePropagation?: boolean;
  readonly provisioningState?: ProvisioningState;
  readonly routes?: readonly Route[];
}

/** Route table resource. */
export interface RouteTable {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: RouteTablePropertiesFormat;
}

/** Response for the list route tables API service call. */
export interface RouteTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteTable[];
}

/** Response for the list routes API service call. */
export interface RouteListResult {
  readonly nextLink?: string;
  readonly value?: readonly Route[];
}

/** Constructor options for {@link RouteTableClient}. */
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

/** Options accepted by `routeTablesListAll`. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group scoped calls. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by `routeTablesGet`. */
export interface RouteTableGetParams extends ResourceGroupParams {
  routeTableName: string;
  expand?: string;
}

/** Options accepted by `routeTablesUpdateTags`. */
export interface RouteTableUpdateTagsParams extends ResourceGroupParams {
  routeTableName: string;
  body: TagsObject;
}

/** Options accepted by `routeTablesCreateOrUpdate`. */
export interface RouteTableCreateOrUpdateParams extends ResourceGroupParams {
  routeTableName: string;
  body: RouteTable;
}

/** Options accepted by `routesList`. */
export interface RoutesListParams extends ResourceGroupParams {
  routeTableName: string;
}

/** Options accepted by `routesGet`. */
export interface RoutesGetParams extends RoutesListParams {
  routeName: string;
}

/** Options accepted by `routesCreateOrUpdate`. */
export interface RoutesCreateOrUpdateParams extends RoutesListParams {
  routeName: string;
  body: Route;
}

/** Union of the zero-argument-ish call shapes shared by every method. */
export type ParamsOf<M extends (...args: never[]) => unknown> = Parameters<M>[0];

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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const ROUTE_TABLES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE_PATH = `${RESOURCE_GROUP_PATH}/{routeTableName}`;
const ROUTES_PATH = `${ROUTE_TABLE_PATH}/routes`;
const ROUTE_PATH = `${ROUTES_PATH}/{routeName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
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
 * Typed client for the Azure Network Route Tables API.
 *
 * @example
 * const client = new RouteTableClient({ accessToken: token });
 * const tables = await client.routeTablesListAll({ subscriptionId: "sub" });
 */
export class RouteTableClient {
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

  /** `GET` all route tables in a subscription. */
  async routeTablesListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/routeTables`;
    return this.request<RouteTableListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` all route tables in a resource group. */
  async routeTablesList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      this.routeTablesPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` the specified route table. */
  async routeTablesGet(
    params: RouteTableGetParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "GET",
      `${this.routeTablesPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT` create or update a route table in a resource group. */
  async routeTablesCreateOrUpdate(
    params: RouteTableCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PUT",
      `${this.routeTablesPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH` update the tags of a route table. */
  async routeTablesUpdateTags(
    params: RouteTableUpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PATCH",
      `${this.routeTablesPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE` the specified route table. */
  async routeTablesDelete(
    params: RouteTableGetParams,
    options: RequestOptions = {}
  ): Promise<RouteTable | undefined> {
    return this.request<RouteTable | undefined>(
      "DELETE",
      `${this.routeTablesPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` all routes in a route table. */
  async routesList(params: RoutesListParams, options: RequestOptions = {}): Promise<RouteListResult> {
    return this.request<RouteListResult>(
      "GET",
      `${this.routeTablesPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}/routes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` the specified route from a route table. */
  async routesGet(params: RoutesGetParams, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>(
      "GET",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` create or update a route in the specified route table. */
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

  /** `DELETE` the specified route from a route table. */
  async routesDelete(params: RoutesGetParams, options: RequestOptions = {}): Promise<Route | undefined> {
    return this.request<Route | undefined>(
      "DELETE",
      this.routePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private routeTablesPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/routeTables"
    );
  }

  private routePath(params: RoutesGetParams): string {
    return (
      `${this.routeTablesPath(params)}/${encodeSegment(params.routeTableName, "routeTableName")}` +
      `/routes/${encodeSegment(params.routeName, "routeName")}`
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

/** Known static endpoint paths of this API (templated where the OpenAPI path is). */
export const ENDPOINT_PATHS = {
  routeTablesSubscription: ROUTE_TABLES_PATH,
  routeTablesResourceGroup: RESOURCE_GROUP_PATH,
  routeTable: ROUTE_TABLE_PATH,
  routes: ROUTES_PATH,
  route: ROUTE_PATH,
} as const;

/** Convenience factory mirroring `new RouteTableClient(options)`. */
export function createClient(options: ClientOptions = {}): RouteTableClient {
  return new RouteTableClient(options);
}
