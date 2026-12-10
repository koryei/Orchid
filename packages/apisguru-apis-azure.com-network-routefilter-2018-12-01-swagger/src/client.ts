/**
 * Zero-dependency TypeScript SDK for the Azure Network RouteFilter API
 * (`apisguru-apis-azure.com-network-routefilter-2018-12-01-swagger`, API version 2018-12-01).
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

/** API version sent as the required `api-version` query parameter. */
export const API_VERSION = "2018-12-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Route filter rule access type. */
export type Access = "Allow" | "Deny";

/** Route filter rule type. */
export type RouteFilterRuleType = "Community";

/** Properties of a route filter rule. */
export interface RouteFilterRulePropertiesFormat {
  readonly access: Access;
  readonly communities: readonly string[];
  readonly routeFilterRuleType: RouteFilterRuleType;
  readonly provisioningState?: string;
}

/** A route filter rule resource. */
export interface RouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** A patch payload for a route filter rule. */
export interface PatchRouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Express route circuit peering reference. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly name?: string;
}

/** Properties of a route filter. */
export interface RouteFilterPropertiesFormat {
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly rules?: readonly RouteFilterRule[];
  readonly provisioningState?: string;
}

/** A route filter resource. */
export interface RouteFilter extends SubResource {
  readonly location: string;
  readonly etag?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** A patch payload for a route filter. */
export interface PatchRouteFilter extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Response for the list route filters operation. */
export interface RouteFilterListResult {
  readonly value?: readonly RouteFilter[];
  readonly nextLink?: string;
}

/** Response for the list route filter rules operation. */
export interface RouteFilterRuleListResult {
  readonly value?: readonly RouteFilterRule[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Static subscription id used when a call omits one. */
  subscriptionId?: string;
  /** Default `api-version` query value (defaults to `2018-12-01`). */
  apiVersion?: string;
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
  /** Overrides the configured `api-version` query value. */
  apiVersion?: string;
  /** Overrides the configured subscription id. */
  subscriptionId?: string;
}

/** Options of a single route filter read. */
export interface GetRouteFilterOptions extends RequestOptions {
  /** Expands referenced express route bgp peering resources. */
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network RouteFilter API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const filters = await client.listRouteFilters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` */
  async listRouteFilters(subscriptionId?: string, options: RequestOptions = {}): Promise<RouteFilterListResult> {
    const sub = this.requireSubscription(subscriptionId ?? options.subscriptionId);
    return this.request<RouteFilterListResult>(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters", { subscriptionId: sub }),
      { "api-version": this.version(options) },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` */
  async listRouteFiltersByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const sub = this.requireSubscription(subscriptionId ?? options.subscriptionId);
    return this.request<RouteFilterListResult>(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
        { subscriptionId: sub, resourceGroupName }
      ),
      { "api-version": this.version(options) },
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}` */
  async getRouteFilter(
    resourceGroupName: string,
    routeFilterName: string,
    options: GetRouteFilterOptions = {}
  ): Promise<RouteFilter> {
    const sub = this.requireSubscription(options.subscriptionId);
    return this.request<RouteFilter>(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName }
      ),
      { "api-version": this.version(options), $expand: options.expand },
      undefined,
      options
    );
  }

  /** `PUT .../routeFilters/{routeFilterName}` */
  async createOrUpdateRouteFilter(
    resourceGroupName: string,
    routeFilterName: string,
    body: RouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const sub = this.requireSubscription(options.subscriptionId);
    return this.request<RouteFilter>(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName }
      ),
      { "api-version": this.version(options) },
      body,
      options
    );
  }

  /** `PATCH .../routeFilters/{routeFilterName}` */
  async updateRouteFilter(
    resourceGroupName: string,
    routeFilterName: string,
    body: PatchRouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const sub = this.requireSubscription(options.subscriptionId);
    return this.request<RouteFilter>(
      "PATCH",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName }
      ),
      { "api-version": this.version(options) },
      body,
      options
    );
  }

  /** `DELETE .../routeFilters/{routeFilterName}` */
  async deleteRouteFilter(
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.requireSubscription(options.subscriptionId);
    await this.request<unknown>(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName }
      ),
      { "api-version": this.version(options) },
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules` */
  async listRouteFilterRules(
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    const sub = this.requireSubscription(options.subscriptionId);
    return this.request<RouteFilterRuleListResult>(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
        { subscriptionId: sub, resourceGroupName, routeFilterName }
      ),
      { "api-version": this.version(options) },
      undefined,
      options
    );
  }

  /** `GET .../routeFilterRules/{ruleName}` */
  async getRouteFilterRule(
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const sub = this.requireSubscription(options.subscriptionId);
    return this.request<RouteFilterRule>(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName, ruleName }
      ),
      { "api-version": this.version(options) },
      undefined,
      options
    );
  }

  /** `PUT .../routeFilterRules/{ruleName}` */
  async createOrUpdateRouteFilterRule(
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: RouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const sub = this.requireSubscription(options.subscriptionId);
    return this.request<RouteFilterRule>(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName, ruleName }
      ),
      { "api-version": this.version(options) },
      body,
      options
    );
  }

  /** `PATCH .../routeFilterRules/{ruleName}` */
  async updateRouteFilterRule(
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: PatchRouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const sub = this.requireSubscription(options.subscriptionId);
    return this.request<RouteFilterRule>(
      "PATCH",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName, ruleName }
      ),
      { "api-version": this.version(options) },
      body,
      options
    );
  }

  /** `DELETE .../routeFilterRules/{ruleName}` */
  async deleteRouteFilterRule(
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.requireSubscription(options.subscriptionId);
    await this.request<unknown>(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
        { subscriptionId: sub, resourceGroupName, routeFilterName, ruleName }
      ),
      { "api-version": this.version(options) },
      undefined,
      options
    );
  }

  private version(options: RequestOptions): string {
    return options.apiVersion ?? this.apiVersion;
  }

  private requireSubscription(subscriptionId: string | undefined): string {
    const sub = subscriptionId ?? this.subscriptionId;
    if (sub === undefined || sub === "") {
      throw new Error("subscriptionId is required");
    }
    return sub;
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok || response.status === 204) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
