/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Table REST API (2017-11-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type RouteNextHopType = "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";

export interface RoutePropertiesFormat {
  addressPrefix?: string;
  nextHopIpAddress?: string;
  nextHopType: RouteNextHopType;
  provisioningState?: string;
}

export interface SubResource {
  id?: string;
}

export interface Route extends SubResource {
  etag?: string;
  name?: string;
  properties?: RoutePropertiesFormat;
}

export interface RouteListResult {
  nextLink?: string;
  value?: Route[];
}

export interface RouteTablePropertiesFormat {
  disableBgpRoutePropagation?: boolean;
  provisioningState?: string;
  routes?: Route[];
  subnets?: SubResource[];
}

export interface RouteTable extends SubResource {
  etag?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: RouteTablePropertiesFormat;
}

export interface RouteTableListResult {
  nextLink?: string;
  value?: RouteTable[];
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface RouteTableScope extends ResourceGroupScope {
  routeTableName: string;
}

export interface RouteScope extends RouteTableScope {
  routeName: string;
}

export interface GetRouteTableParams extends RouteTableScope {
  expand?: string;
}

export interface UpdateTagsParams extends RouteTableScope {
  body: TagsObject;
}

export interface CreateOrUpdateRouteTableParams extends RouteTableScope {
  body: RouteTable;
}

export interface CreateOrUpdateRouteParams extends RouteScope {
  body: Route;
}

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

const ROUTE_TABLES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TABLE = `${ROUTE_TABLES}/{routeTableName}`;
const ROUTES = `${ROUTE_TABLE}/routes`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
    operationId: "RouteTables_ListAll",
  },
  { method: "GET", path: ROUTE_TABLES, operationId: "RouteTables_List" },
  { method: "DELETE", path: ROUTE_TABLE, operationId: "RouteTables_Delete" },
  { method: "GET", path: ROUTE_TABLE, operationId: "RouteTables_Get" },
  { method: "PATCH", path: ROUTE_TABLE, operationId: "RouteTables_UpdateTags" },
  { method: "PUT", path: ROUTE_TABLE, operationId: "RouteTables_CreateOrUpdate" },
  { method: "GET", path: ROUTES, operationId: "Routes_List" },
  { method: "DELETE", path: `${ROUTES}/{routeName}`, operationId: "Routes_Delete" },
  { method: "GET", path: `${ROUTES}/{routeName}`, operationId: "Routes_Get" },
  { method: "PUT", path: `${ROUTES}/{routeName}`, operationId: "Routes_CreateOrUpdate" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RouteTableClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets all route tables in a subscription. */
  async listAllRouteTables(params: SubscriptionScope): Promise<RouteTableListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<RouteTableListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables", { subscriptionId }),
      {}
    );
  }

  /** Gets all route tables in a resource group. */
  async listRouteTables(params: ResourceGroupScope): Promise<RouteTableListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<RouteTableListResult | undefined>(
      "GET",
      buildPath(ROUTE_TABLES, { subscriptionId, resourceGroupName }),
      {}
    );
  }

  /** Deletes the specified route table. */
  async deleteRouteTable(params: RouteTableScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    await this.request<undefined>(
      "DELETE",
      buildPath(ROUTE_TABLE, { subscriptionId, resourceGroupName, routeTableName }),
      {}
    );
  }

  /** Gets the specified route table. */
  async getRouteTable(params: GetRouteTableParams): Promise<RouteTable | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    return this.request<RouteTable | undefined>(
      "GET",
      buildPath(ROUTE_TABLE, { subscriptionId, resourceGroupName, routeTableName }),
      { $expand: params.expand }
    );
  }

  /** Updates a route table tags. */
  async updateRouteTableTags(params: UpdateTagsParams): Promise<RouteTable | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<RouteTable | undefined>(
      "PATCH",
      buildPath(ROUTE_TABLE, { subscriptionId, resourceGroupName, routeTableName }),
      {},
      params.body
    );
  }

  /** Create or updates a route table in a specified resource group. */
  async createOrUpdateRouteTable(params: CreateOrUpdateRouteTableParams): Promise<RouteTable | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<RouteTable | undefined>(
      "PUT",
      buildPath(ROUTE_TABLE, { subscriptionId, resourceGroupName, routeTableName }),
      {},
      params.body
    );
  }

  /** Gets all routes in a route table. */
  async listRoutes(params: RouteTableScope): Promise<RouteListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    return this.request<RouteListResult | undefined>(
      "GET",
      buildPath(ROUTES, { subscriptionId, resourceGroupName, routeTableName }),
      {}
    );
  }

  /** Deletes the specified route from a route table. */
  async deleteRoute(params: RouteScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    const routeName = requireValue("routeName", params.routeName);
    await this.request<undefined>(
      "DELETE",
      buildPath(`${ROUTES}/{routeName}`, { subscriptionId, resourceGroupName, routeTableName, routeName }),
      {}
    );
  }

  /** Gets the specified route from a route table. */
  async getRoute(params: RouteScope): Promise<Route | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    const routeName = requireValue("routeName", params.routeName);
    return this.request<Route | undefined>(
      "GET",
      buildPath(`${ROUTES}/{routeName}`, { subscriptionId, resourceGroupName, routeTableName, routeName }),
      {}
    );
  }

  /** Creates or updates a route in the specified route table. */
  async createOrUpdateRoute(params: CreateOrUpdateRouteParams): Promise<Route | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireValue("routeTableName", params.routeTableName);
    const routeName = requireValue("routeName", params.routeName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Route | undefined>(
      "PUT",
      buildPath(`${ROUTES}/{routeName}`, { subscriptionId, resourceGroupName, routeTableName, routeName }),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): RouteTableClient {
  return new RouteTableClient(options);
}
