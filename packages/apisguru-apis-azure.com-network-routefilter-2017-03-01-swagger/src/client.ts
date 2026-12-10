/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filter Resource
 * Provider (`apisguru-apis-azure.com-network-routefilter-2017-03-01-swagger`).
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

/** Free-form ARM resource tags. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Access type of a route filter rule. */
export type RouteFilterRuleAccess = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Properties of a route filter rule. */
export interface RouteFilterRuleProperties {
  readonly access: RouteFilterRuleAccess;
  readonly communities: readonly string[];
  readonly provisioningState?: string;
  readonly routeFilterRuleType: RouteFilterRuleType;
}

/** A route filter rule resource. */
export interface RouteFilterRule {
  readonly id?: string;
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRuleProperties;
  readonly tags?: ResourceTags;
}

/** Patch payload for a route filter rule. */
export interface PatchRouteFilterRule {
  readonly id?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRuleProperties;
  readonly tags?: ResourceTags;
}

/** Express route circuit peering referenced by a route filter. */
export interface ExpressRouteCircuitPeering {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly azureASN?: number;
    readonly peerASN?: number;
    readonly peeringType?: string;
    readonly primaryPeerAddressPrefix?: string;
    readonly secondaryPeerAddressPrefix?: string;
    readonly state?: string;
    readonly vlanId?: number;
  };
}

/** Properties of a route filter. */
export interface RouteFilterPropertiesFormat {
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly rules?: readonly RouteFilterRule[];
}

/** A route filter resource. */
export interface RouteFilter {
  readonly id?: string;
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: RouteFilterPropertiesFormat;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Patch payload for a route filter. */
export interface PatchRouteFilter {
  readonly id?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterPropertiesFormat;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Response of the list route filters operations. */
export interface RouteFilterListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilter[];
}

/** Response of the list route filter rules operation. */
export interface RouteFilterRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilterRule[];
}

/** Common subscription-scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters scoped to a route filter. */
export interface RouteFilterParams extends ResourceGroupParams {
  routeFilterName: string;
}

/** Parameters scoped to a route filter rule. */
export interface RouteFilterRuleParams extends RouteFilterParams {
  ruleName: string;
}

/** Options accepted by `routeFiltersGet`. */
export interface RouteFilterGetParams extends RouteFilterParams {
  expand?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure Network Route Filter Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const filters = await client.routeFiltersList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` — list all route filters in a subscription. */
  async routeFiltersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/routeFilters`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` — list route filters in a resource group. */
  async routeFiltersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      `${this.filterCollectionPath(params)}`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}` — get the specified route filter. */
  async routeFiltersGet(
    params: RouteFilterGetParams,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "GET",
      this.filterPath(params),
      this.versionQuery(params.apiVersion, params.expand),
      undefined,
      options
    );
  }

  /** `PUT .../routeFilters/{routeFilterName}` — create or update a route filter. */
  async routeFiltersCreateOrUpdate(
    params: RouteFilterParams,
    body: RouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "PUT",
      this.filterPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../routeFilters/{routeFilterName}` — update a route filter. */
  async routeFiltersUpdate(
    params: RouteFilterParams,
    body: PatchRouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "PATCH",
      this.filterPath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../routeFilters/{routeFilterName}` — delete the specified route filter. */
  async routeFiltersDelete(
    params: RouteFilterParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.filterPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules` — list route filter rules in a route filter. */
  async routeFilterRulesListByRouteFilter(
    params: RouteFilterParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    return this.request<RouteFilterRuleListResult>(
      "GET",
      `${this.filterPath(params)}/routeFilterRules`,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../routeFilterRules/{ruleName}` — get the specified rule from a route filter. */
  async routeFilterRulesGet(
    params: RouteFilterRuleParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>(
      "GET",
      this.rulePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../routeFilterRules/{ruleName}` — create or update a rule in a route filter. */
  async routeFilterRulesCreateOrUpdate(
    params: RouteFilterRuleParams,
    body: RouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>(
      "PUT",
      this.rulePath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../routeFilterRules/{ruleName}` — update a rule in a route filter. */
  async routeFilterRulesUpdate(
    params: RouteFilterRuleParams,
    body: PatchRouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>(
      "PATCH",
      this.rulePath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../routeFilterRules/{ruleName}` — delete the specified rule from a route filter. */
  async routeFilterRulesDelete(
    params: RouteFilterRuleParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.rulePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  private versionQuery(apiVersion?: string, expand?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion, $expand: expand };
  }

  private filterCollectionPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/routeFilters"
    );
  }

  private filterPath(params: RouteFilterParams): string {
    return `${this.filterCollectionPath(params)}/${encodeSegment(params.routeFilterName, "routeFilterName")}`;
  }

  private rulePath(params: RouteFilterRuleParams): string {
    return `${this.filterPath(params)}/routeFilterRules/${encodeSegment(params.ruleName, "ruleName")}`;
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
