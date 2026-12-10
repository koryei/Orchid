/**
 * Zero-dependency TypeScript SDK for the Azure Network route table API
 * (`apisguru-apis-azure.com-network-routetable-2019-04-01-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROUTE_TABLES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
    operationId: "RouteTables_ListAll",
  },
  { method: "GET", path: ROUTE_TABLES, operationId: "RouteTables_List" },
  { method: "DELETE", path: `${ROUTE_TABLES}/{routeTableName}`, operationId: "RouteTables_Delete" },
  { method: "GET", path: `${ROUTE_TABLES}/{routeTableName}`, operationId: "RouteTables_Get" },
  { method: "PATCH", path: `${ROUTE_TABLES}/{routeTableName}`, operationId: "RouteTables_UpdateTags" },
  { method: "PUT", path: `${ROUTE_TABLES}/{routeTableName}`, operationId: "RouteTables_CreateOrUpdate" },
  { method: "GET", path: `${ROUTE_TABLES}/{routeTableName}/routes`, operationId: "Routes_List" },
  {
    method: "DELETE",
    path: `${ROUTE_TABLES}/{routeTableName}/routes/{routeName}`,
    operationId: "Routes_Delete",
  },
  { method: "GET", path: `${ROUTE_TABLES}/{routeTableName}/routes/{routeName}`, operationId: "Routes_Get" },
  {
    method: "PUT",
    path: `${ROUTE_TABLES}/{routeTableName}/routes/{routeName}`,
    operationId: "Routes_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Allowed next hop targets for a route. */
export type RouteNextHopType = "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";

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

/** Response of the route table list operations. */
export interface RouteTableListResult {
  value?: RouteTable[];
  nextLink?: string;
}

/** Response of the route list operation. */
export interface RouteListResult {
  value?: Route[];
  nextLink?: string;
}

/** Tags payload used by the PATCH tag update operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used by every operation. */
  subscriptionId?: string;
  /** Default `api-version`, defaults to `2019-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token (Azure AD `user_impersonation` scope). */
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

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Overrides the client subscription id. */
  subscriptionId?: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Per-call options of the operations accepting `$expand`. */
export interface ListOptions extends CallOptions {
  /** Expands referenced resources. */
  expand?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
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

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the Azure Network route table API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const tables = await client.listRouteTables("rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | undefined> = {},
    query: Record<string, QueryValue> = {},
    options: CallOptions = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const raw = pathParams[key];
      if (raw === undefined || raw === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(raw);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", options.apiVersion ?? this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables` */
  listAllRouteTables(options: ListOptions = {}): Promise<RouteTableListResult> {
    return this.send<RouteTableListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      { subscriptionId: this.resolveSubscription(options) },
      { $expand: options.expand },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables` */
  listRouteTables(resourceGroupName: string, options: ListOptions = {}): Promise<RouteTableListResult> {
    return this.send<RouteTableListResult>(
      "GET",
      ROUTE_TABLES,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName },
      { $expand: options.expand },
      undefined,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}` */
  getRouteTable(resourceGroupName: string, routeTableName: string, options: ListOptions = {}): Promise<RouteTable> {
    return this.send<RouteTable>(
      "GET",
      `${ROUTE_TABLES}/{routeTableName}`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName },
      { $expand: options.expand },
      undefined,
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}` */
  createOrUpdateRouteTable(
    resourceGroupName: string,
    routeTableName: string,
    body: RouteTable,
    options: CallOptions = {}
  ): Promise<RouteTable> {
    return this.send<RouteTable>(
      "PUT",
      `${ROUTE_TABLES}/{routeTableName}`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../routeTables/{routeTableName}` */
  updateRouteTableTags(
    resourceGroupName: string,
    routeTableName: string,
    tags: Record<string, string>,
    options: CallOptions = {}
  ): Promise<RouteTable> {
    const body: TagsObject = { tags };
    return this.send<RouteTable>(
      "PATCH",
      `${ROUTE_TABLES}/{routeTableName}`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}` */
  deleteRouteTable(resourceGroupName: string, routeTableName: string, options: CallOptions = {}): Promise<void> {
    return this.send<void>(
      "DELETE",
      `${ROUTE_TABLES}/{routeTableName}`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}/routes` */
  listRoutes(resourceGroupName: string, routeTableName: string, options: CallOptions = {}): Promise<RouteListResult> {
    return this.send<RouteListResult>(
      "GET",
      `${ROUTE_TABLES}/{routeTableName}/routes`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../routeTables/{routeTableName}/routes/{routeName}` */
  getRoute(
    resourceGroupName: string,
    routeTableName: string,
    routeName: string,
    options: CallOptions = {}
  ): Promise<Route> {
    return this.send<Route>(
      "GET",
      `${ROUTE_TABLES}/{routeTableName}/routes/{routeName}`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName, routeName },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../routeTables/{routeTableName}/routes/{routeName}` */
  createOrUpdateRoute(
    resourceGroupName: string,
    routeTableName: string,
    routeName: string,
    body: Route,
    options: CallOptions = {}
  ): Promise<Route> {
    return this.send<Route>(
      "PUT",
      `${ROUTE_TABLES}/{routeTableName}/routes/{routeName}`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName, routeName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../routeTables/{routeTableName}/routes/{routeName}` */
  deleteRoute(
    resourceGroupName: string,
    routeTableName: string,
    routeName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      `${ROUTE_TABLES}/{routeTableName}/routes/{routeName}`,
      { subscriptionId: this.resolveSubscription(options), resourceGroupName, routeTableName, routeName },
      {},
      undefined,
      options
    );
  }

  private resolveSubscription(options: CallOptions): string | undefined {
    return options.subscriptionId ?? this.subscriptionId;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query, options);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
