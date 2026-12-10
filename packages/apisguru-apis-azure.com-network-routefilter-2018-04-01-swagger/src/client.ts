/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filters API
 * (`apisguru-apis-azure.com-network-routefilter-2018-04-01-swagger`).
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

/** Route filter rule access type. */
export type Access = "Allow" | "Deny";

/** Route filter rule type. */
export type RouteFilterRuleType = "Community";

/** Route filter rule properties. */
export interface RouteFilterRuleProperties {
  readonly access: Access;
  readonly communities: readonly string[];
  readonly routeFilterRuleType: RouteFilterRuleType;
  readonly provisioningState?: string;
}

/** A route filter rule resource. */
export interface RouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** A route filter rule patch payload. */
export interface PatchRouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** Route filter properties. */
export interface RouteFilterProperties {
  readonly rules?: readonly RouteFilterRule[];
  readonly peerings?: readonly Record<string, unknown>[];
  readonly provisioningState?: string;
}

/** A route filter resource. */
export interface RouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: RouteFilterProperties;
}

/** A route filter patch payload. */
export interface PatchRouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: RouteFilterProperties;
}

/** Paged route filter list response. */
export interface RouteFilterListResult {
  readonly value?: readonly RouteFilter[];
  readonly nextLink?: string;
}

/** Paged route filter rule list response. */
export interface RouteFilterRuleListResult {
  readonly value?: readonly RouteFilterRule[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** ARM API version, defaults to `2018-04-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Delay between long-running-operation polls in milliseconds (default 100). */
  pollIntervalMs?: number;
  /** Maximum long-running-operation polls (default 20). */
  maxPolls?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  subscriptionId?: string;
}

/** Optional query parameters for `RouteFilters_Get`. */
export interface GetRouteFilterParams {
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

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

function provisioningState(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }
  const properties = (body as { properties?: unknown }).properties;
  if (typeof properties !== "object" || properties === null) {
    return undefined;
  }
  const state = (properties as { provisioningState?: unknown }).provisioningState;
  return typeof state === "string" ? state : undefined;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Route Filters API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", token });
 * const filters = await client.listRouteFilters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly defaultSubscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly pollIntervalMs: number;
  private readonly maxPolls: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultSubscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.pollIntervalMs = options.pollIntervalMs ?? 100;
    this.maxPolls = options.maxPolls ?? 20;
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
  async listRouteFilters(options: RequestOptions = {}): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      this.subscriptionParams(options),
      this.apiQuery(),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` */
  async listRouteFiltersByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      { ...this.subscriptionParams(options), resourceGroupName },
      this.apiQuery(),
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}` */
  async getRouteFilter(
    resourceGroupName: string,
    routeFilterName: string,
    params: GetRouteFilterParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName },
      { ...this.apiQuery(), $expand: params.expand },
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
    return this.request<RouteFilter>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName },
      this.apiQuery(),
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
    return this.request<RouteFilter>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName },
      this.apiQuery(),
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
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName },
      this.apiQuery(),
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
    return this.request<RouteFilterRuleListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName },
      this.apiQuery(),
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
    return this.request<RouteFilterRule>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName, ruleName },
      this.apiQuery(),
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
    return this.request<RouteFilterRule>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName, ruleName },
      this.apiQuery(),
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
    return this.request<RouteFilterRule>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName, ruleName },
      this.apiQuery(),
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
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { ...this.subscriptionParams(options), resourceGroupName, routeFilterName, ruleName },
      this.apiQuery(),
      undefined,
      options
    );
  }

  private apiQuery(): Record<string, QueryValue> {
    return { "api-version": this.apiVersion };
  }

  private subscriptionParams(options: RequestOptions): Record<string, string> {
    const subscriptionId = options.subscriptionId ?? this.defaultSubscriptionId;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    return { subscriptionId };
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    if (this.token) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
    }
    return headers;
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<{ status: number; headers: Headers; parsed: unknown }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const init: RequestInit = {
        method,
        headers: this.buildHeaders(body !== undefined),
        signal: controller.signal,
      };
      if (body !== undefined) {
        init.body = JSON.stringify(body);
      }
      const response = await this.fetchFn(url, init);
      const text = await response.text();
      return { status: response.status, headers: response.headers, parsed: parseBody(text, response.ok) };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const result = await this.send(method, url, body, options);
        if (result.status >= 200 && result.status < 300) {
          const polled = await this.pollIfNeeded(result, options);
          return polled.parsed as T;
        }
        if (RETRYABLE_STATUS.has(result.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(result.headers, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${result.status} for ${method} ${url.pathname}`,
          result.status,
          result.parsed
        );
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
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private async pollIfNeeded(
    result: { status: number; headers: Headers; parsed: unknown },
    options: RequestOptions
  ): Promise<{ status: number; headers: Headers; parsed: unknown }> {
    if (result.status !== 202) {
      return result;
    }
    const location = result.headers.get("Azure-AsyncOperation") ?? result.headers.get("Location");
    if (!location) {
      return result;
    }
    const url = new URL(location);
    let current = result;
    for (let poll = 0; poll < this.maxPolls; poll += 1) {
      await sleep(this.pollIntervalMs);
      current = await this.send("GET", url, undefined, options);
      if (current.status === 204) {
        return current;
      }
      if (current.status >= 400) {
        throw new ApiError(`HTTP ${current.status} for GET ${url.pathname}`, current.status, current.parsed);
      }
      const state = provisioningState(current.parsed);
      if (state === "Failed" || state === "Canceled") {
        throw new ApiError(`Operation ${state} for GET ${url.pathname}`, current.status, current.parsed);
      }
      if (state === "Succeeded" || (current.status === 200 && state === undefined)) {
        return current;
      }
    }
    return current;
  }

  private retryDelay(headers: Headers, attempt: number): number {
    const retryAfter = Number(headers.get("Retry-After") ?? "0");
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
