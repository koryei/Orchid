/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filters API
 * (`apisguru-apis-azure.com-network-routefilter-2017-11-01-swagger`).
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

/** Path parameter bag shared by every operation. */
export interface ResourcePath {
  subscriptionId: string;
  resourceGroupName?: string;
  routeFilterName?: string;
  ruleName?: string;
}

/** Access type of a route filter rule. */
export type Access = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Rule contained inside a route filter. */
export interface RouteFilterRuleProperties {
  readonly access?: Access;
  readonly communities?: readonly string[];
  readonly provisioningState?: string;
  readonly routeFilterRuleType?: RouteFilterRuleType;
}

/** Route Filter Rule resource. */
export interface RouteFilterRule {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** Route Filter Rule resource used for PATCH updates. */
export interface PatchRouteFilterRule {
  readonly id?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** Route Filter resource properties. */
export interface RouteFilterPropertiesFormat {
  readonly peerings?: readonly Record<string, unknown>[];
  readonly provisioningState?: string;
  readonly rules?: readonly RouteFilterRule[];
}

/** Route Filter resource. */
export interface RouteFilter {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: RouteFilterPropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Route Filter resource used for PATCH updates. */
export interface PatchRouteFilter {
  readonly id?: string;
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
  /** API root, defaults to the OpenAPI server (`https://management.azure.com`). */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Value of the required `api-version` query parameter (default `2017-11-01`). */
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
const DEFAULT_API_VERSION = "2017-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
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
 * Typed client for the Azure Network Route Filters API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const filters = await client.routeFiltersList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const absolute = /^[a-z][a-z0-9+.-]*:\/\//i.test(path);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = absolute ? new URL(path) : new URL(`${base}${relative}`);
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` */
  async routeFiltersList(
    path: { subscriptionId: string },
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(path.subscriptionId)}/providers/Microsoft.Network/routeFilters`,
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` */
  async routeFiltersListByResourceGroup(
    path: { subscriptionId: string; resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(path.subscriptionId)}/resourceGroups/${encodeSegment(path.resourceGroupName)}/providers/Microsoft.Network/routeFilters`,
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` */
  async routeFiltersDelete(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.filterPath(path), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` */
  async routeFiltersGet(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string },
    options: RequestOptions & { expand?: string } = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>("GET", this.filterPath(path), { $expand: options.expand }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` */
  async routeFiltersUpdate(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string },
    body: PatchRouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>("PATCH", this.filterPath(path), undefined, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` */
  async routeFiltersCreateOrUpdate(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string },
    body: RouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>("PUT", this.filterPath(path), undefined, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules` */
  async routeFilterRulesListByRouteFilter(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string },
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    return this.request<RouteFilterRuleListResult>(
      "GET",
      `${this.filterPath(path)}/routeFilterRules`,
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}` */
  async routeFilterRulesDelete(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string; ruleName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.rulePath(path), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}` */
  async routeFilterRulesGet(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string; ruleName: string },
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>("GET", this.rulePath(path), undefined, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}` */
  async routeFilterRulesUpdate(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string; ruleName: string },
    body: PatchRouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>("PATCH", this.rulePath(path), undefined, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}` */
  async routeFilterRulesCreateOrUpdate(
    path: { subscriptionId: string; resourceGroupName: string; routeFilterName: string; ruleName: string },
    body: RouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>("PUT", this.rulePath(path), undefined, options, body);
  }

  private filterPath(path: {
    subscriptionId: string;
    resourceGroupName: string;
    routeFilterName: string;
  }): string {
    return `/subscriptions/${encodeSegment(path.subscriptionId)}/resourceGroups/${encodeSegment(
      path.resourceGroupName
    )}/providers/Microsoft.Network/routeFilters/${encodeSegment(path.routeFilterName)}`;
  }

  private rulePath(path: {
    subscriptionId: string;
    resourceGroupName: string;
    routeFilterName: string;
    ruleName: string;
  }): string {
    return `${this.filterPath(path)}/routeFilterRules/${encodeSegment(path.ruleName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(query ?? {}) });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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
