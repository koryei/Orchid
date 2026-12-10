/**
 * Zero-dependency TypeScript SDK for the Azure Network RouteTable REST API (2017-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ResourceBase {
  id?: string;
}

export type RouteNextHopType = "VirtualNetworkGateway" | "VnetLocal" | "Internet" | "VirtualAppliance" | "None";

export interface RoutePropertiesFormat {
  addressPrefix?: string;
  nextHopIpAddress?: string;
  nextHopType: RouteNextHopType;
  provisioningState?: string;
}

export interface Route extends ResourceBase {
  etag?: string;
  name?: string;
  properties?: RoutePropertiesFormat;
}

export interface RouteListResult {
  nextLink?: string;
  value?: Route[];
}

export interface SubnetReference extends ResourceBase {
  name?: string;
  properties?: { addressPrefix?: string };
}

export interface RouteTablePropertiesFormat {
  provisioningState?: string;
  routes?: Route[];
  subnets?: SubnetReference[];
}

export interface RouteTable extends ResourceBase {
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

export interface ListRoutesParams extends RouteTableScope {
  filter?: string;
  top?: number;
  skipToken?: string;
}

export interface CreateRouteTableParams extends RouteTableScope {
  body: RouteTable;
}

export interface CreateRouteParams extends RouteScope {
  body: Route;
}

export interface RouteTableMutationResult {
  routeTable: RouteTable | undefined;
  status: number;
}

export interface RouteMutationResult {
  route: Route | undefined;
  status: number;
}

export interface RawResult<T> {
  data: T;
  status: number;
  headers: Headers;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";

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
    .filter((segment) => segment.length > 0)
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

function requireName(label: string, value: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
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

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (/[\r\n]/.test(key) || /[\r\n]/.test(value)) {
        throw new Error("Invalid CRLF sequence in header value");
      }
      headers.set(key, value);
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined> = {},
    body?: unknown
  ): Promise<RawResult<T>> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(payload !== undefined),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = await readBody(response);
        if (response.ok) {
          return { data: parsed as T, status: response.status, headers: response.headers };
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
  async listAll(params: SubscriptionScope): Promise<RouteTableListResult | undefined> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const result = await this.request<RouteTableListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables", { subscriptionId })
    );
    return result.data;
  }

  /** Gets all route tables in a resource group. */
  async list(params: ResourceGroupScope): Promise<RouteTableListResult | undefined> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const result = await this.request<RouteTableListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables", {
        subscriptionId,
        resourceGroupName,
      })
    );
    return result.data;
  }

  /** Gets the specified route table. */
  async get(params: GetRouteTableParams): Promise<RouteTable | undefined> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireName("routeTableName", params.routeTableName);
    const result = await this.request<RouteTable | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
        { subscriptionId, resourceGroupName, routeTableName }
      ),
      { $expand: params.expand }
    );
    return result.data;
  }

  /** Creates or updates a route table in a specified resource group. */
  async createOrUpdate(params: CreateRouteTableParams): Promise<RouteTableMutationResult> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireName("routeTableName", params.routeTableName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const result = await this.request<RouteTable | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
        { subscriptionId, resourceGroupName, routeTableName }
      ),
      {},
      params.body
    );
    return { routeTable: result.data, status: result.status };
  }

  /** Deletes the specified route table. */
  async del(params: RouteTableScope): Promise<number> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireName("routeTableName", params.routeTableName);
    const result = await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
        { subscriptionId, resourceGroupName, routeTableName }
      )
    );
    return result.status;
  }

  /** Gets all routes in a route table. */
  async listRoutes(params: ListRoutesParams): Promise<RouteListResult | undefined> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireName("routeTableName", params.routeTableName);
    const result = await this.request<RouteListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
        { subscriptionId, resourceGroupName, routeTableName }
      ),
      { $filter: params.filter, $top: params.top, $skipToken: params.skipToken }
    );
    return result.data;
  }

  /** Gets the specified route from a route table. */
  async getRoute(params: RouteScope): Promise<Route | undefined> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireName("routeTableName", params.routeTableName);
    const routeName = requireName("routeName", params.routeName);
    const result = await this.request<Route | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
        { subscriptionId, resourceGroupName, routeTableName, routeName }
      )
    );
    return result.data;
  }

  /** Creates or updates a route in the specified route table. */
  async createOrUpdateRoute(params: CreateRouteParams): Promise<RouteMutationResult> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireName("routeTableName", params.routeTableName);
    const routeName = requireName("routeName", params.routeName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const result = await this.request<Route | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
        { subscriptionId, resourceGroupName, routeTableName, routeName }
      ),
      {},
      params.body
    );
    return { route: result.data, status: result.status };
  }

  /** Deletes the specified route from a route table. */
  async delRoute(params: RouteScope): Promise<number> {
    const subscriptionId = requireName("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireName("resourceGroupName", params.resourceGroupName);
    const routeTableName = requireName("routeTableName", params.routeTableName);
    const routeName = requireName("routeName", params.routeName);
    const result = await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
        { subscriptionId, resourceGroupName, routeTableName, routeName }
      )
    );
    return result.status;
  }
}

export function createClient(options: ClientOptions = {}): RouteTableClient {
  return new RouteTableClient(options);
}
