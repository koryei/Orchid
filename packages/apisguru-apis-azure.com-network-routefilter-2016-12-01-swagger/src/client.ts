/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filter API
 * (`apisguru-apis-azure.com-network-routefilter-2016-12-01-swagger`).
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

/** Access type of a route filter rule. */
export type Access = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Route filter rule properties. */
export interface RouteFilterRulePropertiesFormat {
  readonly access: Access;
  readonly communities: readonly string[];
  readonly routeFilterRuleType: RouteFilterRuleType;
  readonly provisioningState?: string;
}

/** Route filter rule resource. */
export interface RouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties: RouteFilterRulePropertiesFormat;
}

/** Route filter rule resource used by the update operation. */
export interface PatchRouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Route filter properties. */
export interface RouteFilterPropertiesFormat {
  readonly rules?: readonly RouteFilterRule[];
  readonly peerings?: readonly { readonly id?: string }[];
  readonly provisioningState?: string;
}

/** Route filter resource. */
export interface RouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Route filter resource used by the update operation. */
export interface PatchRouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Response for the list route filters operations. */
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
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2016-12-01`. */
  apiVersion?: string;
  /** Subscription id used by templated Azure resource paths. */
  subscriptionId?: string;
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

/** Parameters shared by the subscription-scoped list operation. */
export interface SubscriptionListParams {
  /** Subscription id, overriding the client default. */
  subscriptionId?: string;
  /** Client API version overriding the client default. */
  apiVersion?: string;
}

/** Parameters shared by every resource-group-scoped operation. */
export interface ResourceGroupParams extends SubscriptionListParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters accepted by the route filter operations. */
export interface RouteFilterParams extends ResourceGroupParams {
  /** The name of the route filter. */
  routeFilterName: string;
}

/** Parameters accepted by {@link OrchidClient}.routeFiltersGet. */
export interface RouteFiltersGetParams extends RouteFilterParams {
  /** Expands referenced express route bgp peering resources. */
  expand?: string;
}

/** Parameters accepted by the route filter rule operations. */
export interface RouteFilterRuleParams extends RouteFilterParams {
  /** The name of the rule. */
  ruleName: string;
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#\r\n]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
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
 * Typed client for the Azure Network Route Filter API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const filters = await client.routeFiltersList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  private subscription(params: SubscriptionListParams): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined) {
      throw new Error("subscriptionId is required");
    }
    return sanitizePathSegment(subscriptionId, "subscriptionId");
  }

  private apiVersionOf(params: SubscriptionListParams): string {
    return params.apiVersion ?? this.apiVersion;
  }

  private filterPath(subscription: string, params: RouteFilterParams): string {
    const group = sanitizePathSegment(params.resourceGroupName, "resourceGroupName");
    const filter = sanitizePathSegment(params.routeFilterName, "routeFilterName");
    return `/subscriptions/${subscription}/resourceGroups/${group}/providers/Microsoft.Network/routeFilters/${filter}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` — all route filters in a subscription. */
  async routeFiltersList(
    params: SubscriptionListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const subscription = this.subscription(params);
    return this.request<RouteFilterListResult>(
      "GET",
      `/subscriptions/${subscription}/providers/Microsoft.Network/routeFilters`,
      { "api-version": this.apiVersionOf(params) },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` — all route filters in a resource group. */
  async routeFiltersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const subscription = this.subscription(params);
    const group = sanitizePathSegment(params.resourceGroupName, "resourceGroupName");
    return this.request<RouteFilterListResult>(
      "GET",
      `/subscriptions/${subscription}/resourceGroups/${group}/providers/Microsoft.Network/routeFilters`,
      { "api-version": this.apiVersionOf(params) },
      options
    );
  }

  /** `DELETE .../routeFilters/{routeFilterName}` — deletes the specified route filter. */
  async routeFiltersDelete(params: RouteFilterParams, options: RequestOptions = {}): Promise<unknown> {
    const subscription = this.subscription(params);
    return this.request<unknown>(
      "DELETE",
      this.filterPath(subscription, params),
      { "api-version": this.apiVersionOf(params) },
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}` — gets the specified route filter. */
  async routeFiltersGet(params: RouteFiltersGetParams, options: RequestOptions = {}): Promise<RouteFilter> {
    const subscription = this.subscription(params);
    return this.request<RouteFilter>(
      "GET",
      this.filterPath(subscription, params),
      { "api-version": this.apiVersionOf(params), "$expand": params.expand },
      options
    );
  }

  /** `PATCH .../routeFilters/{routeFilterName}` — updates a route filter. */
  async routeFiltersUpdate(
    params: RouteFilterParams,
    body: PatchRouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const subscription = this.subscription(params);
    return this.request<RouteFilter>(
      "PATCH",
      this.filterPath(subscription, params),
      { "api-version": this.apiVersionOf(params) },
      options,
      body
    );
  }

  /** `PUT .../routeFilters/{routeFilterName}` — creates or updates a route filter. */
  async routeFiltersCreateOrUpdate(
    params: RouteFilterParams,
    body: RouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const subscription = this.subscription(params);
    return this.request<RouteFilter>(
      "PUT",
      this.filterPath(subscription, params),
      { "api-version": this.apiVersionOf(params) },
      options,
      body
    );
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules` — all rules in a route filter. */
  async routeFilterRulesListByRouteFilter(
    params: RouteFilterParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    const subscription = this.subscription(params);
    return this.request<RouteFilterRuleListResult>(
      "GET",
      `${this.filterPath(subscription, params)}/routeFilterRules`,
      { "api-version": this.apiVersionOf(params) },
      options
    );
  }

  private rulePath(subscription: string, params: RouteFilterRuleParams): string {
    const rule = sanitizePathSegment(params.ruleName, "ruleName");
    return `${this.filterPath(subscription, params)}/routeFilterRules/${rule}`;
  }

  /** `DELETE .../routeFilterRules/{ruleName}` — deletes the specified rule. */
  async routeFilterRulesDelete(params: RouteFilterRuleParams, options: RequestOptions = {}): Promise<unknown> {
    const subscription = this.subscription(params);
    return this.request<unknown>(
      "DELETE",
      this.rulePath(subscription, params),
      { "api-version": this.apiVersionOf(params) },
      options
    );
  }

  /** `GET .../routeFilterRules/{ruleName}` — gets the specified rule. */
  async routeFilterRulesGet(params: RouteFilterRuleParams, options: RequestOptions = {}): Promise<RouteFilterRule> {
    const subscription = this.subscription(params);
    return this.request<RouteFilterRule>(
      "GET",
      this.rulePath(subscription, params),
      { "api-version": this.apiVersionOf(params) },
      options
    );
  }

  /** `PATCH .../routeFilterRules/{ruleName}` — updates a rule in a route filter. */
  async routeFilterRulesUpdate(
    params: RouteFilterRuleParams,
    body: PatchRouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const subscription = this.subscription(params);
    return this.request<RouteFilterRule>(
      "PATCH",
      this.rulePath(subscription, params),
      { "api-version": this.apiVersionOf(params) },
      options,
      body
    );
  }

  /** `PUT .../routeFilterRules/{ruleName}` — creates or updates a rule in a route filter. */
  async routeFilterRulesCreateOrUpdate(
    params: RouteFilterRuleParams,
    body: RouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const subscription = this.subscription(params);
    return this.request<RouteFilterRule>(
      "PUT",
      this.rulePath(subscription, params),
      { "api-version": this.apiVersionOf(params) },
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
