/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filters API
 * (`apisguru-apis-azure.com-network-routefilter-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Canonical path templates of the OpenAPI document. */
export const API_PATHS = {
  subscriptionFilters: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
  resourceGroupFilters:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
  filter:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
  rules:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
  rule:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: API_PATHS.subscriptionFilters, operationId: "RouteFilters_List" },
  { method: "GET", path: API_PATHS.resourceGroupFilters, operationId: "RouteFilters_ListByResourceGroup" },
  { method: "DELETE", path: API_PATHS.filter, operationId: "RouteFilters_Delete" },
  { method: "GET", path: API_PATHS.filter, operationId: "RouteFilters_Get" },
  { method: "PATCH", path: API_PATHS.filter, operationId: "RouteFilters_Update" },
  { method: "PUT", path: API_PATHS.filter, operationId: "RouteFilters_CreateOrUpdate" },
  { method: "GET", path: API_PATHS.rules, operationId: "RouteFilterRules_ListByRouteFilter" },
  { method: "DELETE", path: API_PATHS.rule, operationId: "RouteFilterRules_Delete" },
  { method: "GET", path: API_PATHS.rule, operationId: "RouteFilterRules_Get" },
  { method: "PATCH", path: API_PATHS.rule, operationId: "RouteFilterRules_Update" },
  { method: "PUT", path: API_PATHS.rule, operationId: "RouteFilterRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter bag used to expand a path template. */
export type PathParams = Readonly<object>;

/** Access type of a route filter rule. */
export type RouteFilterRuleAccess = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Properties of a route filter rule. */
export interface RouteFilterRuleProperties {
  readonly access?: RouteFilterRuleAccess;
  readonly communities?: readonly string[];
  readonly provisioningState?: string;
  readonly routeFilterRuleType?: RouteFilterRuleType;
}

/** A route filter rule resource. */
export interface RouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** Reference to an express route circuit peering. */
export interface ExpressRouteCircuitPeeringRef {
  readonly id?: string;
}

/** Properties of a route filter. */
export interface RouteFilterProperties {
  readonly rules?: readonly RouteFilterRule[];
  readonly peerings?: readonly ExpressRouteCircuitPeeringRef[];
  readonly provisioningState?: string;
}

/** A route filter resource. */
export interface RouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: RouteFilterProperties;
}

/** Patch payload for a route filter. */
export interface PatchRouteFilter {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: RouteFilterProperties;
}

/** Patch payload for a route filter rule. */
export interface PatchRouteFilterRule {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: RouteFilterRuleProperties;
}

/** Response of the route filter list operations. */
export interface RouteFilterListResult {
  readonly value?: readonly RouteFilter[];
  readonly nextLink?: string;
}

/** Response of the route filter rule list operation. */
export interface RouteFilterRuleListResult {
  readonly value?: readonly RouteFilterRule[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-08-01`. */
  apiVersion?: string;
  /** Bearer token for the `azure_auth` OAuth2 security scheme. */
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
  readonly signal?: AbortSignal;
}

/** Shared query options. */
export interface ListParams {
  readonly apiVersion?: string;
}

/** Query options of the route filter get operation. */
export interface GetRouteFilterParams extends ListParams {
  readonly expand?: string;
}

/** Path parameters of a route filter operation. */
export interface RouteFilterPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly routeFilterName: string;
}

/** Path parameters of a route filter rule operation. */
export interface RouteFilterRulePathParams extends RouteFilterPathParams {
  readonly ruleName: string;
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function readParam(params: PathParams, key: string): unknown {
  return Object.hasOwn(params, key) ? Reflect.get(params, key) : undefined;
}

function encodePathParam(key: string, value: string): string {
  if (/[\u0000-\u001f\u007f/\\]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter "${key}": separators and control characters are not allowed`);
  }
  return encodeURIComponent(value);
}

/** Expand `{name}` placeholders of a path template with encoded values. */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^{}]+)\}/g, (match: string, key: string): string => {
    const value = readParam(params, key);
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(key, String(value));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJsonOrText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function retryAfterMs(response: Response, fallback: number): number {
  const raw = response.headers.get("Retry-After");
  if (!raw) {
    return fallback;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 5_000);
  }
  const date = Date.parse(raw);
  if (!Number.isNaN(date)) {
    return Math.min(Math.max(date - Date.now(), 0), 5_000);
  }
  return fallback;
}

/**
 * Typed client for the Azure Network Route Filters API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const filters = await client.routeFiltersList("sub-id");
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    params: PathParams = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${expandPath(template, params)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` */
  async routeFiltersList(
    subscriptionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.send<RouteFilterListResult>(
      "GET",
      API_PATHS.subscriptionFilters,
      { subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` */
  async routeFiltersListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.send<RouteFilterListResult>(
      "GET",
      API_PATHS.resourceGroupFilters,
      { subscriptionId, resourceGroupName },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}` */
  async routeFiltersGet(
    path: RouteFilterPathParams,
    params: GetRouteFilterParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.send<RouteFilter>(
      "GET",
      API_PATHS.filter,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../routeFilters/{routeFilterName}` */
  async routeFiltersCreateOrUpdate(
    path: RouteFilterPathParams,
    body: RouteFilter,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.send<RouteFilter>(
      "PUT",
      API_PATHS.filter,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../routeFilters/{routeFilterName}` */
  async routeFiltersUpdate(
    path: RouteFilterPathParams,
    body: PatchRouteFilter,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.send<RouteFilter>(
      "PATCH",
      API_PATHS.filter,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../routeFilters/{routeFilterName}` */
  async routeFiltersDelete(
    path: RouteFilterPathParams,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      API_PATHS.filter,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules` */
  async routeFilterRulesListByRouteFilter(
    path: RouteFilterPathParams,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    return this.send<RouteFilterRuleListResult>(
      "GET",
      API_PATHS.rules,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../routeFilterRules/{ruleName}` */
  async routeFilterRulesGet(
    path: RouteFilterRulePathParams,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.send<RouteFilterRule>(
      "GET",
      API_PATHS.rule,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../routeFilterRules/{ruleName}` */
  async routeFilterRulesCreateOrUpdate(
    path: RouteFilterRulePathParams,
    body: RouteFilterRule,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.send<RouteFilterRule>(
      "PUT",
      API_PATHS.rule,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../routeFilterRules/{ruleName}` */
  async routeFilterRulesUpdate(
    path: RouteFilterRulePathParams,
    body: PatchRouteFilterRule,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.send<RouteFilterRule>(
      "PATCH",
      API_PATHS.rule,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../routeFilterRules/{ruleName}` */
  async routeFilterRulesDelete(
    path: RouteFilterRulePathParams,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      API_PATHS.rule,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const externallyAborted = options.signal?.aborted === true;

      let response: Response;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      } catch (error) {
        if (attempt < this.maxRetries && !externallyAborted) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }

      const text = await response.text();
      if (response.ok) {
        if (text.length === 0) {
          return undefined as unknown as T;
        }
        try {
          return JSON.parse(text) as T;
        } catch {
          throw new ApiError("Malformed JSON response", response.status, text);
        }
      }

      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        const delay = retryAfterMs(response, this.baseDelayMs * (attempt + 1));
        attempt += 1;
        await sleep(delay);
        continue;
      }

      throw new ApiError(
        `HTTP ${response.status} for ${method} ${template}`,
        response.status,
        parseJsonOrText(text)
      );
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
