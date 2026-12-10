/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filter API
 * (`apisguru-apis-azure.com-network-routefilter-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FILTERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}";
const RULES = `${FILTERS}/routeFilterRules`;
const RULE = `${RULES}/{ruleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters", operationId: "RouteFilters_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters", operationId: "RouteFilters_ListByResourceGroup" },
  { method: "DELETE", path: FILTERS, operationId: "RouteFilters_Delete" },
  { method: "GET", path: FILTERS, operationId: "RouteFilters_Get" },
  { method: "PATCH", path: FILTERS, operationId: "RouteFilters_Update" },
  { method: "PUT", path: FILTERS, operationId: "RouteFilters_CreateOrUpdate" },
  { method: "GET", path: RULES, operationId: "RouteFilterRules_ListByRouteFilter" },
  { method: "DELETE", path: RULE, operationId: "RouteFilterRules_Delete" },
  { method: "GET", path: RULE, operationId: "RouteFilterRules_Get" },
  { method: "PATCH", path: RULE, operationId: "RouteFilterRules_Update" },
  { method: "PUT", path: RULE, operationId: "RouteFilterRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access type of a route filter rule. */
export type RuleAccess = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Express route circuit peering reference attached to a route filter. */
export interface ExpressRouteCircuitPeering extends SubResource {
  name?: string;
  properties?: Record<string, unknown>;
}

/** Properties of a route filter. */
export interface RouteFilterPropertiesFormat {
  peerings?: ExpressRouteCircuitPeering[];
  provisioningState?: string;
  rules?: RouteFilterRule[];
}

/** Properties of a route filter rule. */
export interface RouteFilterRulePropertiesFormat {
  access: RuleAccess;
  communities: string[];
  provisioningState?: string;
  routeFilterRuleType: RouteFilterRuleType;
}

/** Route filter rule resource. */
export interface RouteFilterRule extends SubResource {
  etag?: string;
  location?: string;
  name?: string;
  properties?: RouteFilterRulePropertiesFormat;
}

/** Route filter rule resource payload for PATCH requests. */
export interface PatchRouteFilterRule extends SubResource {
  etag?: string;
  name?: string;
  properties?: RouteFilterRulePropertiesFormat;
}

/** Route filter resource. */
export interface RouteFilter extends SubResource {
  etag?: string;
  location?: string;
  name?: string;
  properties?: RouteFilterPropertiesFormat;
  tags?: Record<string, string>;
  type?: string;
}

/** Route filter resource payload for PATCH requests. */
export interface PatchRouteFilter extends SubResource {
  etag?: string;
  name?: string;
  properties?: RouteFilterPropertiesFormat;
  tags?: Record<string, string>;
  type?: string;
}

/** Paged list of route filters. */
export interface RouteFilterListResult {
  nextLink?: string;
  value?: RouteFilter[];
}

/** Paged list of route filter rules. */
export interface RouteFilterRuleListResult {
  nextLink?: string;
  value?: RouteFilterRule[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query value (default `2018-10-01`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization` on every request. */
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

/** Path parameters shared by every route filter operation. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Path parameters addressing a resource group scope. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Path parameters addressing one route filter. */
export interface RouteFilterScope extends ResourceGroupScope {
  routeFilterName: string;
}

/** Path parameters addressing one route filter rule. */
export interface RouteFilterRuleScope extends RouteFilterScope {
  ruleName: string;
}

/** Parameters for `RouteFilters_List`. */
export interface ListRouteFiltersParams extends SubscriptionScope, RequestOptions {}

/** Parameters for `RouteFilters_ListByResourceGroup`. */
export interface ListRouteFiltersByResourceGroupParams extends ResourceGroupScope, RequestOptions {}

/** Parameters for `RouteFilters_Get`. */
export interface GetRouteFilterParams extends RouteFilterScope, RequestOptions {
  /** Expands referenced express route bgp peering resources. */
  expand?: string;
}

/** Parameters for `RouteFilters_Delete`. */
export interface DeleteRouteFilterParams extends RouteFilterScope, RequestOptions {}

/** Parameters for `RouteFilters_Update`. */
export interface UpdateRouteFilterParams extends RouteFilterScope, RequestOptions {
  body: PatchRouteFilter;
}

/** Parameters for `RouteFilters_CreateOrUpdate`. */
export interface CreateOrUpdateRouteFilterParams extends RouteFilterScope, RequestOptions {
  body: RouteFilter;
}

/** Parameters for `RouteFilterRules_ListByRouteFilter`. */
export interface ListRouteFilterRulesParams extends RouteFilterScope, RequestOptions {}

/** Parameters for `RouteFilterRules_Get`. */
export interface GetRouteFilterRuleParams extends RouteFilterRuleScope, RequestOptions {}

/** Parameters for `RouteFilterRules_Delete`. */
export interface DeleteRouteFilterRuleParams extends RouteFilterRuleScope, RequestOptions {}

/** Parameters for `RouteFilterRules_Update`. */
export interface UpdateRouteFilterRuleParams extends RouteFilterRuleScope, RequestOptions {
  body: PatchRouteFilterRule;
}

/** Parameters for `RouteFilterRules_CreateOrUpdate`. */
export interface CreateOrUpdateRouteFilterRuleParams extends RouteFilterRuleScope, RequestOptions {
  body: RouteFilterRule;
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
const DEFAULT_API_VERSION = "2018-10-01";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Route Filter API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const filters = await client.listRouteFilters({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET` route filters in a subscription. */
  async listRouteFilters(params: ListRouteFiltersParams): Promise<RouteFilterListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters", {
      subscriptionId: params.subscriptionId,
    });
    return (await this.request("GET", path, {}, undefined, params)) as RouteFilterListResult;
  }

  /** `GET` route filters in a resource group. */
  async listRouteFiltersByResourceGroup(
    params: ListRouteFiltersByResourceGroupParams
  ): Promise<RouteFilterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return (await this.request("GET", path, {}, undefined, params)) as RouteFilterListResult;
  }

  /** `GET` one route filter. */
  async getRouteFilter(params: GetRouteFilterParams): Promise<RouteFilter> {
    const path = fillPath(FILTERS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
    });
    return (await this.request("GET", path, { "$expand": params.expand }, undefined, params)) as RouteFilter;
  }

  /** `PUT` create or replace one route filter. */
  async createOrUpdateRouteFilter(params: CreateOrUpdateRouteFilterParams): Promise<RouteFilter> {
    const path = fillPath(FILTERS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
    });
    return (await this.request("PUT", path, {}, params.body, params)) as RouteFilter;
  }

  /** `PATCH` update one route filter. */
  async updateRouteFilter(params: UpdateRouteFilterParams): Promise<RouteFilter> {
    const path = fillPath(FILTERS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
    });
    return (await this.request("PATCH", path, {}, params.body, params)) as RouteFilter;
  }

  /** `DELETE` one route filter. */
  async deleteRouteFilter(params: DeleteRouteFilterParams): Promise<void> {
    const path = fillPath(FILTERS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
    });
    await this.request("DELETE", path, {}, undefined, params);
  }

  /** `GET` route filter rules contained in a route filter. */
  async listRouteFilterRules(params: ListRouteFilterRulesParams): Promise<RouteFilterRuleListResult> {
    const path = fillPath(RULES, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
    });
    return (await this.request("GET", path, {}, undefined, params)) as RouteFilterRuleListResult;
  }

  /** `GET` one route filter rule. */
  async getRouteFilterRule(params: GetRouteFilterRuleParams): Promise<RouteFilterRule> {
    const path = fillPath(RULE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
      ruleName: params.ruleName,
    });
    return (await this.request("GET", path, {}, undefined, params)) as RouteFilterRule;
  }

  /** `PUT` create or replace one route filter rule. */
  async createOrUpdateRouteFilterRule(
    params: CreateOrUpdateRouteFilterRuleParams
  ): Promise<RouteFilterRule> {
    const path = fillPath(RULE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
      ruleName: params.ruleName,
    });
    return (await this.request("PUT", path, {}, params.body, params)) as RouteFilterRule;
  }

  /** `PATCH` update one route filter rule. */
  async updateRouteFilterRule(params: UpdateRouteFilterRuleParams): Promise<RouteFilterRule> {
    const path = fillPath(RULE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
      ruleName: params.ruleName,
    });
    return (await this.request("PATCH", path, {}, params.body, params)) as RouteFilterRule;
  }

  /** `DELETE` one route filter rule. */
  async deleteRouteFilterRule(params: DeleteRouteFilterRuleParams): Promise<void> {
    const path = fillPath(RULE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
      ruleName: params.ruleName,
    });
    await this.request("DELETE", path, {}, undefined, params);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
          return parsed;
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
