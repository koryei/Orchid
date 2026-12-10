/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filters REST API
 * (`apisguru-apis-azure.com-network-routefilter-2019-02-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `setTimeout`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly sdkMethod: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const SUBSCRIPTION_ROUTE_FILTERS_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Network/routeFilters`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const ROUTE_FILTERS_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.Network/routeFilters`;
const ROUTE_FILTER_PATH = `${ROUTE_FILTERS_PATH}/{routeFilterName}`;
const ROUTE_FILTER_RULES_PATH = `${ROUTE_FILTER_PATH}/routeFilterRules`;
const ROUTE_FILTER_RULE_PATH = `${ROUTE_FILTER_RULES_PATH}/{ruleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: SUBSCRIPTION_ROUTE_FILTERS_PATH,
    operationId: "RouteFilters_List",
    sdkMethod: "listRouteFilters",
  },
  {
    method: "GET",
    path: ROUTE_FILTERS_PATH,
    operationId: "RouteFilters_ListByResourceGroup",
    sdkMethod: "listRouteFiltersByResourceGroup",
  },
  {
    method: "DELETE",
    path: ROUTE_FILTER_PATH,
    operationId: "RouteFilters_Delete",
    sdkMethod: "deleteRouteFilter",
  },
  {
    method: "GET",
    path: ROUTE_FILTER_PATH,
    operationId: "RouteFilters_Get",
    sdkMethod: "getRouteFilter",
  },
  {
    method: "PATCH",
    path: ROUTE_FILTER_PATH,
    operationId: "RouteFilters_Update",
    sdkMethod: "updateRouteFilter",
  },
  {
    method: "PUT",
    path: ROUTE_FILTER_PATH,
    operationId: "RouteFilters_CreateOrUpdate",
    sdkMethod: "createOrUpdateRouteFilter",
  },
  {
    method: "GET",
    path: ROUTE_FILTER_RULES_PATH,
    operationId: "RouteFilterRules_ListByRouteFilter",
    sdkMethod: "listRouteFilterRules",
  },
  {
    method: "DELETE",
    path: ROUTE_FILTER_RULE_PATH,
    operationId: "RouteFilterRules_Delete",
    sdkMethod: "deleteRouteFilterRule",
  },
  {
    method: "GET",
    path: ROUTE_FILTER_RULE_PATH,
    operationId: "RouteFilterRules_Get",
    sdkMethod: "getRouteFilterRule",
  },
  {
    method: "PATCH",
    path: ROUTE_FILTER_RULE_PATH,
    operationId: "RouteFilterRules_Update",
    sdkMethod: "updateRouteFilterRule",
  },
  {
    method: "PUT",
    path: ROUTE_FILTER_RULE_PATH,
    operationId: "RouteFilterRules_CreateOrUpdate",
    sdkMethod: "createOrUpdateRouteFilterRule",
  },
];

/** Access mode of a route filter rule. */
export type Access = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Reference to another subresource. */
export interface SubResource {
  /** Resource ID. */
  readonly id?: string;
}

/** A BGP peering of an Express Route circuit. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
}

/** Properties of a route filter rule. */
export interface RouteFilterRulePropertiesFormat {
  /** Access to be allowed or denied. */
  readonly access: Access;
  /** BGP community values to filter on, e.g. `12076:5010`. */
  readonly communities: readonly string[];
  /** Provisioning state of the resource. */
  readonly provisioningState?: string;
  /** The rule type of the rule. */
  readonly routeFilterRuleType: RouteFilterRuleType;
}

/** Route Filter Rule Resource. */
export interface RouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Patch representation of a route filter rule. */
export interface PatchRouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Properties of a route filter. */
export interface RouteFilterPropertiesFormat {
  /** References to express route circuit peerings. */
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  /** Provisioning state of the resource. */
  readonly provisioningState?: string;
  /** Rules contained within the route filter. */
  readonly rules?: readonly RouteFilterRule[];
}

/** Route Filter Resource. */
export interface RouteFilter extends SubResource {
  /** Resource location. */
  readonly location: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Patch representation of a route filter. */
export interface PatchRouteFilter extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Response for the List Route Filters API call. */
export interface RouteFilterListResult {
  /** URL to get the next set of results. */
  readonly nextLink?: string;
  /** Route filters of the page. */
  readonly value?: readonly RouteFilter[];
}

/** Response for the List Route Filter Rules API call. */
export interface RouteFilterRuleListResult {
  /** URL to get the next set of results. */
  readonly nextLink?: string;
  /** Route filter rules of the page. */
  readonly value?: readonly RouteFilterRule[];
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2019-02-01`). */
  apiVersion?: string;
  /** Default Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token, or an async provider refreshing it on every request. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for retryable statuses and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Upper bound of a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Maximum number of in-flight requests (default 8). */
  maxConcurrentRequests?: number;
  /** Sliding-window request budget per second (default 50). */
  maxRequestsPerSecond?: number;
  /** Poll interval while awaiting a long-running operation (default 500). */
  pollIntervalMs?: number;
  /** Deadline while awaiting a long-running operation (default 60000). */
  pollTimeoutMs?: number;
  /** Clock used for backoff and throttling (default `Date.now`). */
  now?: () => number;
  /** Sleep implementation used for backoff and polling. */
  sleep?: (ms: number) => Promise<void>;
}

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Overrides the client `subscriptionId`. */
  subscriptionId?: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
  /** Waits for Azure long-running operations to finish (mutations only). */
  waitForCompletion?: boolean;
}

/** Parameters of `RouteFilters_List`. */
export type RouteFilterListParams = CallOptions;

/** Parameters of `RouteFilters_ListByResourceGroup`. */
export interface RouteFilterListByResourceGroupParams extends CallOptions {
  resourceGroupName: string;
}

/** Parameters addressing a single route filter. */
export interface RouteFilterScopedParams extends CallOptions {
  resourceGroupName: string;
  routeFilterName: string;
}

/** Parameters of `RouteFilters_Get`. */
export interface RouteFilterGetParams extends RouteFilterScopedParams {
  /** Expands referenced express route bgp peering resources. */
  expand?: string;
}

/** Parameters of `RouteFilters_CreateOrUpdate`. */
export interface RouteFilterCreateOrUpdateParams extends RouteFilterScopedParams {
  body: RouteFilter;
}

/** Parameters of `RouteFilters_Update`. */
export interface RouteFilterUpdateParams extends RouteFilterScopedParams {
  body: PatchRouteFilter;
}

/** Parameters of `RouteFilterRules_ListByRouteFilter`. */
export type RouteFilterRuleListParams = RouteFilterScopedParams;

/** Parameters addressing a single route filter rule. */
export interface RouteFilterRuleScopedParams extends RouteFilterScopedParams {
  ruleName: string;
}

/** Parameters of `RouteFilterRules_CreateOrUpdate`. */
export interface RouteFilterRuleCreateOrUpdateParams extends RouteFilterRuleScopedParams {
  body: RouteFilterRule;
}

/** Parameters of `RouteFilterRules_Update`. */
export interface RouteFilterRuleUpdateParams extends RouteFilterRuleScopedParams {
  body: PatchRouteFilterRule;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;
  readonly requestId: string | undefined;

  constructor(
    message: string,
    status: number,
    body: unknown,
    code?: string,
    requestId?: string
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
    this.requestId = requestId;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([408, 429, 500, 502, 503, 504]);
const IN_PROGRESS_STATUS = new Set<string>([
  "Accepted",
  "Creating",
  "Deleting",
  "InProgress",
  "Updating",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function assertHeaderValue(value: string, header: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${header}`);
  }
  return value;
}

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Bounded concurrency gate handing out release callbacks. */
class Semaphore {
  private available: number;
  private readonly waiters: Array<() => void> = [];

  constructor(limit: number) {
    this.available = Math.max(1, Math.floor(limit));
  }

  async acquire(): Promise<() => void> {
    if (this.available > 0) {
      this.available -= 1;
    } else {
      await new Promise<void>((resolve) => {
        this.waiters.push(resolve);
      });
    }
    let released = false;
    return () => {
      if (released) {
        return;
      }
      released = true;
      const next = this.waiters.shift();
      if (next === undefined) {
        this.available += 1;
      } else {
        next();
      }
    };
  }
}

/** Sliding-window request limiter. */
class RateLimiter {
  private readonly stamps: number[] = [];
  private readonly limit: number;
  private readonly now: () => number;
  private readonly sleepFn: (ms: number) => Promise<void>;

  constructor(limit: number, now: () => number, sleepFn: (ms: number) => Promise<void>) {
    this.limit = Math.max(1, Math.floor(limit));
    this.now = now;
    this.sleepFn = sleepFn;
  }

  async acquire(): Promise<void> {
    for (;;) {
      const current = this.now();
      while (this.stamps.length > 0 && current - (this.stamps[0] ?? current) >= 1000) {
        this.stamps.shift();
      }
      if (this.stamps.length < this.limit) {
        this.stamps.push(current);
        return;
      }
      const oldest = this.stamps[0] ?? current;
      await this.sleepFn(Math.max(1, 1000 - (current - oldest)));
    }
  }
}

interface RequestSpec {
  method: string;
  path: string;
  pathParams: Record<string, string>;
  query: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  waitForCompletion?: boolean;
}

/**
 * Typed client for the Azure Network Route Filters API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", accessToken: token });
 * const filters = await client.listRouteFilters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;

  private readonly accessToken: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly fetchFn: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly pollIntervalMs: number;
  private readonly pollTimeoutMs: number;
  private readonly now: () => number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly limiter: RateLimiter;
  private readonly semaphore: Semaphore;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.pollIntervalMs = options.pollIntervalMs ?? 500;
    this.pollTimeoutMs = options.pollTimeoutMs ?? 60_000;
    this.now = options.now ?? (() => Date.now());
    this.sleepFn = options.sleep ?? sleep;
    this.limiter = new RateLimiter(options.maxRequestsPerSecond ?? 50, this.now, this.sleepFn);
    this.semaphore = new Semaphore(options.maxConcurrentRequests ?? 8);
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    const expanded = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeSegment(value, name);
    });
    const url = new URL(expanded, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters`. */
  async listRouteFilters(params: RouteFilterListParams = {}): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>({
      method: "GET",
      path: SUBSCRIPTION_ROUTE_FILTERS_PATH,
      pathParams: { subscriptionId: this.subscription(params.subscriptionId) },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: params.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters`. */
  async listRouteFiltersByResourceGroup(
    params: RouteFilterListByResourceGroupParams
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>({
      method: "GET",
      path: ROUTE_FILTERS_PATH,
      pathParams: {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: params.signal,
    });
  }

  /** `GET .../routeFilters/{routeFilterName}`. */
  async getRouteFilter(params: RouteFilterGetParams): Promise<RouteFilter> {
    return this.request<RouteFilter>({
      method: "GET",
      path: ROUTE_FILTER_PATH,
      pathParams: this.filterParams(params),
      query: {
        "api-version": params.apiVersion ?? this.apiVersion,
        $expand: params.expand,
      },
      signal: params.signal,
    });
  }

  /** `PUT .../routeFilters/{routeFilterName}`. */
  async createOrUpdateRouteFilter(params: RouteFilterCreateOrUpdateParams): Promise<RouteFilter> {
    return this.request<RouteFilter>({
      method: "PUT",
      path: ROUTE_FILTER_PATH,
      pathParams: this.filterParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      signal: params.signal,
      waitForCompletion: params.waitForCompletion,
    });
  }

  /** `PATCH .../routeFilters/{routeFilterName}`. */
  async updateRouteFilter(params: RouteFilterUpdateParams): Promise<RouteFilter> {
    return this.request<RouteFilter>({
      method: "PATCH",
      path: ROUTE_FILTER_PATH,
      pathParams: this.filterParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      signal: params.signal,
      waitForCompletion: params.waitForCompletion,
    });
  }

  /** `DELETE .../routeFilters/{routeFilterName}`. */
  async deleteRouteFilter(params: RouteFilterScopedParams): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: ROUTE_FILTER_PATH,
      pathParams: this.filterParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: params.signal,
      waitForCompletion: params.waitForCompletion,
    });
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules`. */
  async listRouteFilterRules(
    params: RouteFilterRuleListParams
  ): Promise<RouteFilterRuleListResult> {
    return this.request<RouteFilterRuleListResult>({
      method: "GET",
      path: ROUTE_FILTER_RULES_PATH,
      pathParams: this.filterParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: params.signal,
    });
  }

  /** `GET .../routeFilterRules/{ruleName}`. */
  async getRouteFilterRule(params: RouteFilterRuleScopedParams): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>({
      method: "GET",
      path: ROUTE_FILTER_RULE_PATH,
      pathParams: this.ruleParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: params.signal,
    });
  }

  /** `PUT .../routeFilterRules/{ruleName}`. */
  async createOrUpdateRouteFilterRule(
    params: RouteFilterRuleCreateOrUpdateParams
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>({
      method: "PUT",
      path: ROUTE_FILTER_RULE_PATH,
      pathParams: this.ruleParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      signal: params.signal,
      waitForCompletion: params.waitForCompletion,
    });
  }

  /** `PATCH .../routeFilterRules/{ruleName}`. */
  async updateRouteFilterRule(params: RouteFilterRuleUpdateParams): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>({
      method: "PATCH",
      path: ROUTE_FILTER_RULE_PATH,
      pathParams: this.ruleParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      signal: params.signal,
      waitForCompletion: params.waitForCompletion,
    });
  }

  /** `DELETE .../routeFilterRules/{ruleName}`. */
  async deleteRouteFilterRule(params: RouteFilterRuleScopedParams): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: ROUTE_FILTER_RULE_PATH,
      pathParams: this.ruleParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: params.signal,
      waitForCompletion: params.waitForCompletion,
    });
  }

  private subscription(override: string | undefined): string {
    const value = override ?? this.subscriptionId;
    if (value === undefined || value.length === 0) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return value;
  }

  private filterParams(params: RouteFilterScopedParams): Record<string, string> {
    return {
      subscriptionId: this.subscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
    };
  }

  private ruleParams(params: RouteFilterRuleScopedParams): Record<string, string> {
    return { ...this.filterParams(params), ruleName: params.ruleName };
  }

  private async createHeaders(
    extra: Record<string, string | undefined> = {}
  ): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderValue(value, key));
    }
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== "") {
        headers.set(key, assertHeaderValue(value, key));
      }
    }
    headers.set("Accept", "application/json");
    const token =
      typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
    if (token !== undefined && token.length > 0) {
      headers.set("Authorization", `Bearer ${assertHeaderValue(token, "accessToken")}`);
    }
    return headers;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const url = this.buildUrl(spec.path, spec.pathParams, spec.query);
    const headers = await this.createHeaders();
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    let response = await this.execute(spec.method, url, headers, payload, spec.signal);
    if (!response.ok) {
      throw await this.toApiError(response, spec.method, url.pathname);
    }
    if (response.status === 202 && spec.waitForCompletion === true) {
      await this.awaitAsyncOperation(response, headers, spec.signal);
      if (spec.method === "DELETE") {
        return undefined as T;
      }
      response = await this.execute("GET", url, headers, undefined, spec.signal);
      if (!response.ok) {
        throw await this.toApiError(response, "GET", url.pathname);
      }
    }
    if (spec.method === "DELETE" || response.status === 204) {
      await response.body?.cancel();
      return undefined as T;
    }
    return (await readJson(response)) as T;
  }

  private async execute(
    method: string,
    url: URL,
    headers: Headers,
    body: string | undefined,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    for (let attempt = 0; ; attempt += 1) {
      await this.limiter.acquire();
      const release = await this.semaphore.acquire();
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        const forwardAbort = (): void => controller.abort();
        if (signal !== undefined) {
          if (signal.aborted) {
            controller.abort();
          } else {
            signal.addEventListener("abort", forwardAbort, { once: true });
          }
        }
        try {
          const init: RequestInit = { method, headers, signal: controller.signal };
          if (body !== undefined) {
            init.body = body;
          }
          const response = await this.fetchFn(url, init);
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            const delay = this.retryDelay(response, attempt);
            await response.body?.cancel();
            await this.sleepFn(delay);
            continue;
          }
          return response;
        } catch (error) {
          if (signal?.aborted === true || controller.signal.aborted || attempt >= this.maxRetries) {
            throw error;
          }
          await this.sleepFn(this.backoff(attempt));
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener("abort", forwardAbort);
        }
      } finally {
        release();
      }
    }
  }

  private backoff(attempt: number): number {
    const exponential = Math.min(this.maxDelayMs, this.baseDelayMs * 2 ** attempt);
    return Math.max(1, Math.round(exponential * (0.5 + Math.random() / 2)));
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(this.maxDelayMs, Math.round(seconds * 1000));
      }
      const date = Date.parse(header);
      if (!Number.isNaN(date)) {
        return Math.min(this.maxDelayMs, Math.max(0, date - this.now()));
      }
    }
    return this.backoff(attempt);
  }

  private async awaitAsyncOperation(
    response: Response,
    headers: Headers,
    signal: AbortSignal | undefined
  ): Promise<void> {
    const location =
      response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location");
    await response.body?.cancel();
    if (location === null) {
      return;
    }
    const url = this.secureUrl(location);
    const deadline = this.now() + this.pollTimeoutMs;
    for (;;) {
      if (this.now() >= deadline) {
        throw new ApiError("Timed out waiting for the long-running operation", 408, undefined);
      }
      await this.sleepFn(this.pollIntervalMs);
      const poll = await this.execute("GET", url, headers, undefined, signal);
      if (poll.status === 202) {
        await poll.body?.cancel();
        continue;
      }
      if (!poll.ok) {
        throw await this.toApiError(poll, "GET", url.pathname);
      }
      const payload = await readJson(poll);
      const status =
        isRecord(payload) && typeof payload["status"] === "string"
          ? payload["status"]
          : "Succeeded";
      if (IN_PROGRESS_STATUS.has(status)) {
        continue;
      }
      if (status === "Failed" || status === "Canceled") {
        throw new ApiError(`Long-running operation ${status}`, poll.status, payload);
      }
      return;
    }
  }

  private secureUrl(location: string): URL {
    const url = new URL(location, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private async toApiError(response: Response, method: string, path: string): Promise<ApiError> {
    const text = await response.text();
    let payload: unknown = text;
    if (text.length > 0) {
      try {
        payload = JSON.parse(text) as unknown;
      } catch {
        payload = text;
      }
    }
    const message =
      isRecord(payload) && typeof payload["message"] === "string"
        ? payload["message"]
        : `HTTP ${response.status} for ${method} ${path}`;
    const code =
      isRecord(payload) && typeof payload["code"] === "string" ? payload["code"] : undefined;
    const requestId = response.headers.get("x-ms-request-id") ?? undefined;
    return new ApiError(message, response.status, payload, code, requestId);
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("Malformed JSON response", response.status, text);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
