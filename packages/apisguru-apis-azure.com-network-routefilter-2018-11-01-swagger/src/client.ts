/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filter API
 * (`apisguru-apis-azure.com-network-routefilter-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const FILTERS_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const FILTERS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER = `${FILTERS_BY_RESOURCE_GROUP}/{routeFilterName}`;
const RULES = `${FILTER}/routeFilterRules`;
const RULE = `${RULES}/{ruleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: FILTERS_BY_SUBSCRIPTION, operationId: "RouteFilters_List" },
  { method: "GET", path: FILTERS_BY_RESOURCE_GROUP, operationId: "RouteFilters_ListByResourceGroup" },
  { method: "DELETE", path: FILTER, operationId: "RouteFilters_Delete" },
  { method: "GET", path: FILTER, operationId: "RouteFilters_Get" },
  { method: "PATCH", path: FILTER, operationId: "RouteFilters_Update" },
  { method: "PUT", path: FILTER, operationId: "RouteFilters_CreateOrUpdate" },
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
export type RouteFilterAccess = "Allow" | "Deny";

/** Properties of a route filter rule. */
export interface RouteFilterRuleProperties {
  readonly access?: RouteFilterAccess;
  readonly communities?: readonly string[];
  readonly provisioningState?: string;
  readonly routeFilterRuleType?: "Community";
}

/** A route filter rule resource. */
export interface RouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** A partial route filter rule resource used by PATCH. */
export interface PatchRouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** Properties of a route filter. */
export interface RouteFilterProperties {
  readonly peerings?: readonly Record<string, unknown>[];
  readonly provisioningState?: string;
  readonly rules?: readonly RouteFilterRule[];
}

/** A route filter resource. */
export interface RouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly location?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: RouteFilterProperties;
}

/** A partial route filter resource used by PATCH. */
export interface PatchRouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: RouteFilterProperties;
}

/** Paged route filter listing. */
export interface RouteFilterListResult {
  readonly value?: readonly RouteFilter[];
  readonly nextLink?: string;
}

/** Paged route filter rule listing. */
export interface RouteFilterRuleListResult {
  readonly value?: readonly RouteFilterRule[];
  readonly nextLink?: string;
}

/** Scope identifying one Azure subscription. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Scope identifying a resource group inside a subscription. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope identifying one route filter. */
export interface RouteFilterScope extends ResourceGroupScope {
  routeFilterName: string;
}

/** Scope identifying one route filter rule. */
export interface RouteFilterRuleScope extends RouteFilterScope {
  ruleName: string;
}

/** Query parameters shared by every operation. */
export interface ApiVersionQuery {
  /** Client API version; defaults to `2018-11-01`. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version sent as `api-version`, defaults to `2018-11-01`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Follow Azure long-running operation status URLs (default true). */
  pollAsync?: boolean;
  /** Maximum status polls per long-running operation (default 30). */
  maxPollAttempts?: number;
  /** Delay between status polls in milliseconds (default 1000). */
  pollDelayMs?: number;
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
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PENDING_STATES = new Set<string>(["Accepted", "InProgress", "Updating", "Deleting", "Creating"]);
const FAILED_STATES = new Set<string>(["Failed", "Canceled"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (/[/\\?#]/.test(value) || value.includes("..") || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizeSegment(key, value);
  });
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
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

function operationState(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const status = record["status"];
  if (typeof status === "string") {
    return status;
  }
  const direct = record["provisioningState"];
  if (typeof direct === "string") {
    return direct;
  }
  const properties = record["properties"];
  if (typeof properties === "object" && properties !== null) {
    const nested = (properties as Record<string, unknown>)["provisioningState"];
    if (typeof nested === "string") {
      return nested;
    }
  }
  return undefined;
}

/**
 * Typed client for the Azure Network Route Filter API.
 *
 * @example
 * const client = new OrchidClient({ apiVersion: "2018-11-01" });
 * const filters = await client.listRouteFilters({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly pollAsync: boolean;
  private readonly maxPollAttempts: number;
  private readonly pollDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.pollAsync = options.pollAsync ?? true;
    this.maxPollAttempts = options.maxPollAttempts ?? 30;
    this.pollDelayMs = options.pollDelayMs ?? 1_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` collection of route filters in a subscription. */
  async listRouteFilters(
    params: SubscriptionScope & ApiVersionQuery,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const path = fillPath(FILTERS_BY_SUBSCRIPTION, { subscriptionId: params.subscriptionId });
    return this.request<RouteFilterListResult>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET` collection of route filters in a resource group. */
  async listRouteFiltersByResourceGroup(
    params: ResourceGroupScope & ApiVersionQuery,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const path = fillPath(FILTERS_BY_RESOURCE_GROUP, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.request<RouteFilterListResult>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET` one route filter, optionally expanding peerings. */
  async getRouteFilter(
    params: RouteFilterScope & ApiVersionQuery & { expand?: string },
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const path = fillPath(FILTER, this.filterPath(params));
    const query = this.versionQuery(params.apiVersion);
    query["$expand"] = params.expand;
    return this.request<RouteFilter>("GET", path, query, undefined, options);
  }

  /** `PUT` create or update a route filter. */
  async createOrUpdateRouteFilter(
    params: RouteFilterScope & ApiVersionQuery & { body: RouteFilter },
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const path = fillPath(FILTER, this.filterPath(params));
    return this.request<RouteFilter>("PUT", path, this.versionQuery(params.apiVersion), params.body, options);
  }

  /** `PATCH` update a route filter. */
  async updateRouteFilter(
    params: RouteFilterScope & ApiVersionQuery & { body: PatchRouteFilter },
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const path = fillPath(FILTER, this.filterPath(params));
    return this.request<RouteFilter>("PATCH", path, this.versionQuery(params.apiVersion), params.body, options);
  }

  /** `DELETE` a route filter. */
  async deleteRouteFilter(params: RouteFilterScope & ApiVersionQuery, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(FILTER, this.filterPath(params));
    await this.request<unknown>("DELETE", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `GET` collection of rules inside a route filter. */
  async listRouteFilterRules(
    params: RouteFilterScope & ApiVersionQuery,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    const path = fillPath(RULES, this.filterPath(params));
    return this.request<RouteFilterRuleListResult>(
      "GET",
      path,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET` one rule inside a route filter. */
  async getRouteFilterRule(
    params: RouteFilterRuleScope & ApiVersionQuery,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const path = fillPath(RULE, this.rulePath(params));
    return this.request<RouteFilterRule>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** `PUT` create or update a rule inside a route filter. */
  async createOrUpdateRouteFilterRule(
    params: RouteFilterRuleScope & ApiVersionQuery & { body: RouteFilterRule },
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const path = fillPath(RULE, this.rulePath(params));
    return this.request<RouteFilterRule>("PUT", path, this.versionQuery(params.apiVersion), params.body, options);
  }

  /** `PATCH` update a rule inside a route filter. */
  async updateRouteFilterRule(
    params: RouteFilterRuleScope & ApiVersionQuery & { body: PatchRouteFilterRule },
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const path = fillPath(RULE, this.rulePath(params));
    return this.request<RouteFilterRule>("PATCH", path, this.versionQuery(params.apiVersion), params.body, options);
  }

  /** `DELETE` a rule inside a route filter. */
  async deleteRouteFilterRule(
    params: RouteFilterRuleScope & ApiVersionQuery,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(RULE, this.rulePath(params));
    await this.request<unknown>("DELETE", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /**
   * Poll an Azure long-running operation status URL until it leaves a pending
   * state. Only URLs on the configured API origin are followed (SSRF guard).
   */
  async pollAsyncOperation(statusUrl: string, signal?: AbortSignal): Promise<unknown> {
    const origin = new URL(this.baseUrl).origin;
    let target = statusUrl;
    for (let attempt = 0; attempt < this.maxPollAttempts; attempt += 1) {
      const url = new URL(target, this.baseUrl);
      if (url.origin !== origin) {
        throw new Error("Poll URL origin mismatch (SSRF blocked)");
      }
      const response = await this.fetchFn(url, {
        method: "GET",
        headers: this.buildHeaders(false),
        signal,
      });
      const text = await response.text();
      const parsed = parseBody(text, response.ok);
      if (!response.ok) {
        throw new ApiError(`Polling failed with HTTP ${response.status}`, response.status, parsed);
      }
      const state = operationState(parsed);
      if (state !== undefined && FAILED_STATES.has(state)) {
        throw new ApiError(`Long-running operation ${state}`, response.status, parsed);
      }
      if (response.status === 202 || (state !== undefined && PENDING_STATES.has(state))) {
        await sleep(this.pollDelayMs);
        continue;
      }
      const next = response.headers.get("Location");
      if (next !== null && parsed === undefined) {
        target = next;
        await sleep(this.pollDelayMs);
        continue;
      }
      return parsed;
    }
    throw new Error("Long-running operation timed out");
  }

  private filterPath(params: RouteFilterScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      routeFilterName: params.routeFilterName,
    };
  }

  private rulePath(params: RouteFilterRuleScope): Record<string, string> {
    return { ...this.filterPath(params), ruleName: params.ruleName };
  }

  private versionQuery(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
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
    return headers;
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

        if (response.status === 202) {
          const statusUrl = response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location");
          if (statusUrl !== null && this.pollAsync) {
            return (await this.pollAsyncOperation(statusUrl, options.signal)) as T;
          }
          return parseBody(text, true) as T;
        }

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
