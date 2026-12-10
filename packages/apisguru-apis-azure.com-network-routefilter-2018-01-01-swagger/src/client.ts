/**
 * Zero-dependency TypeScript SDK for the Azure Route Filter Resource Provider
 * (`apisguru-apis-azure.com-network-routefilter-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}`;
const SUBSCRIPTION_ROUTE_FILTERS = `${SUBSCRIPTION_BASE}/providers/Microsoft.Network/routeFilters`;
const RESOURCE_GROUP_ROUTE_FILTERS = `${RESOURCE_GROUP_BASE}/providers/Microsoft.Network/routeFilters`;
const ROUTE_FILTER = `${RESOURCE_GROUP_ROUTE_FILTERS}/{routeFilterName}`;
const ROUTE_FILTER_RULES = `${ROUTE_FILTER}/routeFilterRules`;
const ROUTE_FILTER_RULE = `${ROUTE_FILTER_RULES}/{ruleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_ROUTE_FILTERS, operationId: "RouteFilters_List" },
  { method: "GET", path: RESOURCE_GROUP_ROUTE_FILTERS, operationId: "RouteFilters_ListByResourceGroup" },
  { method: "DELETE", path: ROUTE_FILTER, operationId: "RouteFilters_Delete" },
  { method: "GET", path: ROUTE_FILTER, operationId: "RouteFilters_Get" },
  { method: "PATCH", path: ROUTE_FILTER, operationId: "RouteFilters_Update" },
  { method: "PUT", path: ROUTE_FILTER, operationId: "RouteFilters_CreateOrUpdate" },
  { method: "GET", path: ROUTE_FILTER_RULES, operationId: "RouteFilterRules_ListByRouteFilter" },
  { method: "DELETE", path: ROUTE_FILTER_RULE, operationId: "RouteFilterRules_Delete" },
  { method: "GET", path: ROUTE_FILTER_RULE, operationId: "RouteFilterRules_Get" },
  { method: "PATCH", path: ROUTE_FILTER_RULE, operationId: "RouteFilterRules_Update" },
  { method: "PUT", path: ROUTE_FILTER_RULE, operationId: "RouteFilterRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The access type of a route filter rule. */
export type Access = "Allow" | "Deny";

/** The rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common resource representation. */
export interface Resource extends SubResource {
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Route Filter Rule Resource properties. */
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

/** Route Filter Rule Resource used by the PATCH operation. */
export interface PatchRouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** A reference to an express route circuit peering. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly name?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Route Filter Resource properties. */
export interface RouteFilterPropertiesFormat {
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly rules?: readonly RouteFilterRule[];
}

/** Route Filter Resource. */
export interface RouteFilter extends Resource {
  readonly etag?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Route Filter Resource used by the PATCH operation. */
export interface PatchRouteFilter extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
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

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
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

/** Parameters identifying an Azure subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters identifying a single route filter. */
export interface RouteFilterParams extends ResourceGroupParams {
  readonly routeFilterName: string;
}

/** Parameters identifying a single route filter rule. */
export interface RouteFilterRuleParams extends RouteFilterParams {
  readonly ruleName: string;
}

/** Optional query parameter for the route filter GET operation. */
export interface RouteFilterGetParams extends RouteFilterParams {
  readonly expand?: string;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** One decoded HTTP response with the interesting metadata preserved. */
interface ResponseEnvelope<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
}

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

function optionalQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null) {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Azure Route Filter Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const filters = await client.routeFiltersList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` */
  async routeFiltersList(params: SubscriptionParams, options: RequestOptions = {}): Promise<RouteFilterListResult> {
    const response = await this.request<RouteFilterListResult>(
      "GET",
      SUBSCRIPTION_ROUTE_FILTERS,
      { subscriptionId: params.subscriptionId },
      {},
      options
    );
    return response.data;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` */
  async routeFiltersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const response = await this.request<RouteFilterListResult>(
      "GET",
      RESOURCE_GROUP_ROUTE_FILTERS,
      this.resourceGroupPathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `DELETE .../routeFilters/{routeFilterName}` */
  async routeFiltersDelete(params: RouteFilterParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", ROUTE_FILTER, this.routeFilterPathParams(params), {}, options);
  }

  /** `GET .../routeFilters/{routeFilterName}` */
  async routeFiltersGet(params: RouteFilterGetParams, options: RequestOptions = {}): Promise<RouteFilter> {
    const response = await this.request<RouteFilter>(
      "GET",
      ROUTE_FILTER,
      this.routeFilterPathParams(params),
      optionalQuery({ "$expand": params.expand }),
      options
    );
    return response.data;
  }

  /** `PATCH .../routeFilters/{routeFilterName}` */
  async routeFiltersUpdate(
    params: RouteFilterParams & { readonly body: PatchRouteFilter },
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const response = await this.request<RouteFilter>(
      "PATCH",
      ROUTE_FILTER,
      this.routeFilterPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `PUT .../routeFilters/{routeFilterName}` */
  async routeFiltersCreateOrUpdate(
    params: RouteFilterParams & { readonly body: RouteFilter },
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const response = await this.request<RouteFilter>(
      "PUT",
      ROUTE_FILTER,
      this.routeFilterPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules` */
  async routeFilterRulesListByRouteFilter(
    params: RouteFilterParams,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    const response = await this.request<RouteFilterRuleListResult>(
      "GET",
      ROUTE_FILTER_RULES,
      this.routeFilterPathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `DELETE .../routeFilterRules/{ruleName}` */
  async routeFilterRulesDelete(params: RouteFilterRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", ROUTE_FILTER_RULE, this.rulePathParams(params), {}, options);
  }

  /** `GET .../routeFilterRules/{ruleName}` */
  async routeFilterRulesGet(params: RouteFilterRuleParams, options: RequestOptions = {}): Promise<RouteFilterRule> {
    const response = await this.request<RouteFilterRule>(
      "GET",
      ROUTE_FILTER_RULE,
      this.rulePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PATCH .../routeFilterRules/{ruleName}` */
  async routeFilterRulesUpdate(
    params: RouteFilterRuleParams & { readonly body: PatchRouteFilterRule },
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const response = await this.request<RouteFilterRule>(
      "PATCH",
      ROUTE_FILTER_RULE,
      this.rulePathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `PUT .../routeFilterRules/{ruleName}` */
  async routeFilterRulesCreateOrUpdate(
    params: RouteFilterRuleParams & { readonly body: RouteFilterRule },
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const response = await this.request<RouteFilterRule>(
      "PUT",
      ROUTE_FILTER_RULE,
      this.rulePathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  private resourceGroupPathParams(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private routeFilterPathParams(params: RouteFilterParams): Record<string, PathValue> {
    return { ...this.resourceGroupPathParams(params), routeFilterName: params.routeFilterName };
  }

  private rulePathParams(params: RouteFilterRuleParams): Record<string, PathValue> {
    return { ...this.routeFilterPathParams(params), ruleName: params.ruleName };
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
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
