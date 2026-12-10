/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filter API
 * (`apisguru-apis-azure.com-network-routefilter-2019-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
    operationId: "RouteFilters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
    operationId: "RouteFilters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
    operationId: "RouteFilterRules_ListByRouteFilter",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Access mode of a route filter rule. */
export type Access = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a route filter rule. */
export interface RouteFilterRulePropertiesFormat {
  readonly access: Access;
  readonly communities: readonly string[];
  readonly provisioningState?: string;
  readonly routeFilterRuleType: RouteFilterRuleType;
}

/** Route Filter Rule Resource. */
export interface RouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Route Filter Rule Resource used by PATCH requests. */
export interface PatchRouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Properties of a route filter. */
export interface RouteFilterPropertiesFormat {
  readonly ipv6Peerings?: readonly SubResource[];
  readonly peerings?: readonly SubResource[];
  readonly provisioningState?: string;
  readonly rules?: readonly RouteFilterRule[];
}

/** Route Filter Resource. */
export interface RouteFilter extends SubResource {
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: RouteFilterPropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Route Filter Resource used by PATCH requests. */
export interface PatchRouteFilter extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterPropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for the ListRouteFilters API service call. */
export interface RouteFilterListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilter[];
}

/** Response for the ListRouteFilterRules API service call. */
export interface RouteFilterRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilterRule[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one route filter. */
export interface RouteFilterParams {
  readonly resourceGroupName: string;
  readonly routeFilterName: string;
}

/** Parameters identifying one route filter rule. */
export interface RouteFilterRuleParams extends RouteFilterParams {
  readonly ruleName: string;
}

/** Options accepted by the route filter GET operation. */
export interface GetRouteFilterOptions extends RequestOptions {
  /** Expands referenced express route bgp peering resources. */
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER_PATH = `${GROUP_PATH}/{routeFilterName}`;
const RULE_PATH = `${FILTER_PATH}/routeFilterRules/{ruleName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Route Filter API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const filters = await client.listRouteFilters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../providers/Microsoft.Network/routeFilters` — all route filters in a subscription. */
  async listRouteFilters(options: RequestOptions = {}): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>("GET", SUBSCRIPTION_PATH, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../routeFilters` — route filters in a resource group. */
  async listRouteFiltersByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>("GET", GROUP_PATH, { resourceGroupName }, undefined, options);
  }

  /** `GET .../routeFilters/{routeFilterName}` — one route filter. */
  async getRouteFilter(params: RouteFilterParams, options: GetRouteFilterOptions = {}): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "GET",
      FILTER_PATH,
      { ...params },
      undefined,
      options,
      { $expand: options.expand }
    );
  }

  /** `PUT .../routeFilters/{routeFilterName}` — create or update one route filter (long running). */
  async createOrUpdateRouteFilter(
    params: RouteFilterParams,
    body: RouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>("PUT", FILTER_PATH, { ...params }, body, options);
  }

  /** `PATCH .../routeFilters/{routeFilterName}` — update one route filter (long running). */
  async updateRouteFilter(
    params: RouteFilterParams,
    body: PatchRouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>("PATCH", FILTER_PATH, { ...params }, body, options);
  }

  /** `DELETE .../routeFilters/{routeFilterName}` — delete one route filter (long running). */
  async deleteRouteFilter(params: RouteFilterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", FILTER_PATH, { ...params }, undefined, options);
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules` — rules of one route filter. */
  async listRouteFilterRules(
    params: RouteFilterParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    return this.request<RouteFilterRuleListResult>("GET", `${FILTER_PATH}/routeFilterRules`, { ...params }, undefined, options);
  }

  /** `GET .../routeFilterRules/{ruleName}` — one route filter rule. */
  async getRouteFilterRule(params: RouteFilterRuleParams, options: RequestOptions = {}): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>("GET", RULE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../routeFilterRules/{ruleName}` — create or update one rule (long running). */
  async createOrUpdateRouteFilterRule(
    params: RouteFilterRuleParams,
    body: RouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>("PUT", RULE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../routeFilterRules/{ruleName}` — update one rule (long running). */
  async updateRouteFilterRule(
    params: RouteFilterRuleParams,
    body: PatchRouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>("PATCH", RULE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../routeFilterRules/{ruleName}` — delete one rule (long running). */
  async deleteRouteFilterRule(params: RouteFilterRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", RULE_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...extraQuery,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
