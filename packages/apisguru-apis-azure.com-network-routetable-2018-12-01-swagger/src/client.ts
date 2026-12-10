/**
 * Zero-dependency TypeScript SDK for the Azure Network RouteTables API
 * (`apisguru-apis-azure.com-network-routetable-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_ROUTE_TABLES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables";
const RESOURCE_GROUP_ROUTE_TABLES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE_ITEM = `${RESOURCE_GROUP_ROUTE_TABLES}/{routeTableName}`;
const ROUTES_COLLECTION = `${ROUTE_TABLE_ITEM}/routes`;
const ROUTE_ITEM = `${ROUTES_COLLECTION}/{routeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_ROUTE_TABLES, operationId: "RouteTables_ListAll" },
  { method: "GET", path: RESOURCE_GROUP_ROUTE_TABLES, operationId: "RouteTables_List" },
  { method: "DELETE", path: ROUTE_TABLE_ITEM, operationId: "RouteTables_Delete" },
  { method: "GET", path: ROUTE_TABLE_ITEM, operationId: "RouteTables_Get" },
  { method: "PATCH", path: ROUTE_TABLE_ITEM, operationId: "RouteTables_UpdateTags" },
  { method: "PUT", path: ROUTE_TABLE_ITEM, operationId: "RouteTables_CreateOrUpdate" },
  { method: "GET", path: ROUTES_COLLECTION, operationId: "Routes_List" },
  { method: "DELETE", path: ROUTE_ITEM, operationId: "Routes_Delete" },
  { method: "GET", path: ROUTE_ITEM, operationId: "Routes_Get" },
  { method: "PUT", path: ROUTE_ITEM, operationId: "Routes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Allowed Azure next-hop types for a route. */
export type NextHopType =
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "Internet"
  | "VirtualAppliance"
  | "None";

/** Properties of a route resource. */
export interface RouteProperties {
  readonly addressPrefix?: string;
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: NextHopType;
  readonly provisioningState?: string;
}

/** Route resource. */
export interface Route {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: RouteProperties;
}

/** Properties of a route table resource. */
export interface RouteTableProperties {
  readonly disableBgpRoutePropagation?: boolean;
  readonly provisioningState?: string;
  readonly routes?: readonly Route[];
  readonly subnets?: readonly { readonly id?: string }[];
}

/** Route table resource. */
export interface RouteTable {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: RouteTableProperties;
}

/** Response of the route table list operations. */
export interface RouteTableListResult {
  readonly value?: readonly RouteTable[];
  readonly nextLink?: string;
}

/** Response of the route list operation. */
export interface RouteListResult {
  readonly value?: readonly Route[];
  readonly nextLink?: string;
}

/** Tags payload used by the PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Path parameters identifying a subscription. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
}

/** Path parameters identifying a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** Path parameters identifying a route table. */
export interface RouteTableScope extends ResourceGroupScope {
  readonly routeTableName: string;
}

/** Path parameters identifying a route. */
export interface RouteScope extends RouteTableScope {
  readonly routeName: string;
}

/** Optional `$expand` query parameter. */
export interface ExpandParam {
  readonly $expand?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-12-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, params: object): string {
  const lookup = params as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = lookup[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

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
 * Typed client for the Azure Network RouteTables API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const tables = await client.listRouteTables({ subscriptionId: "sub", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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
  async listAllRouteTables(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      fillPath(SUBSCRIPTION_ROUTE_TABLES, params),
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables` */
  async listRouteTables(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<RouteTableListResult> {
    return this.request<RouteTableListResult>(
      "GET",
      fillPath(RESOURCE_GROUP_ROUTE_TABLES, params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}` */
  async getRouteTable(
    params: RouteTableScope & ExpandParam,
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "GET",
      fillPath(ROUTE_TABLE_ITEM, params),
      { $expand: params.$expand },
      undefined,
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}` */
  async createOrUpdateRouteTable(
    params: RouteTableScope & { readonly body: RouteTable },
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PUT",
      fillPath(ROUTE_TABLE_ITEM, params),
      {},
      params.body,
      options
    );
  }

  /** `PATCH .../routeTables/{routeTableName}` */
  async updateRouteTableTags(
    params: RouteTableScope & { readonly body: TagsObject },
    options: RequestOptions = {}
  ): Promise<RouteTable> {
    return this.request<RouteTable>(
      "PATCH",
      fillPath(ROUTE_TABLE_ITEM, params),
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}` */
  async deleteRouteTable(params: RouteTableScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", fillPath(ROUTE_TABLE_ITEM, params), {}, undefined, options);
  }

  /** `GET .../routeTables/{routeTableName}/routes` */
  async listRoutes(params: RouteTableScope, options: RequestOptions = {}): Promise<RouteListResult> {
    return this.request<RouteListResult>(
      "GET",
      fillPath(ROUTES_COLLECTION, params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../routes/{routeName}` */
  async getRoute(params: RouteScope, options: RequestOptions = {}): Promise<Route> {
    return this.request<Route>("GET", fillPath(ROUTE_ITEM, params), {}, undefined, options);
  }

  /** `PUT .../routes/{routeName}` */
  async createOrUpdateRoute(
    params: RouteScope & { readonly body: Route },
    options: RequestOptions = {}
  ): Promise<Route> {
    return this.request<Route>("PUT", fillPath(ROUTE_ITEM, params), {}, params.body, options);
  }

  /** `DELETE .../routes/{routeName}` */
  async deleteRoute(params: RouteScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", fillPath(ROUTE_ITEM, params), {}, undefined, options);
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
        if (this.bearerToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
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
