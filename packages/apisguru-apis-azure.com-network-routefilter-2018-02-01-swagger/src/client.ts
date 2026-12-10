/**
 * Zero-dependency TypeScript SDK for the Azure Network route filter /
 * route filter rule management API
 * (`apisguru-apis-azure.com-network-routefilter-2018-02-01-swagger`).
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

/** The access type of a route filter rule. */
export type AccessType = "Allow" | "Deny";

/** The rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** A route filter rule. */
export interface RouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Route filter rule properties. */
export interface RouteFilterRulePropertiesFormat {
  readonly access: AccessType;
  readonly communities: readonly string[];
  readonly provisioningState?: string;
  readonly routeFilterRuleType: RouteFilterRuleType;
}

/** A route filter resource. */
export interface RouteFilter extends SubResource {
  readonly etag?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Route filter properties. */
export interface RouteFilterPropertiesFormat {
  readonly peerings?: readonly Record<string, unknown>[];
  readonly provisioningState?: string;
  readonly rules?: readonly RouteFilterRule[];
}

/** Response for the list route filters API service call. */
export interface RouteFilterListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilter[];
}

/** Response for the list route filter rules API service call. */
export interface RouteFilterRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilterRule[];
}

/** Patch payload for a route filter. */
export interface PatchRouteFilter extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Patch payload for a route filter rule. */
export interface PatchRouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Azure error body returned for failed management operations. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the subscription-wide list operation. */
export interface ListParams extends CommonParams {}

/** Parameters of the resource-group scoped list operation. */
export interface ListByResourceGroupParams extends CommonParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of the single route filter operations. */
export interface RouteFilterParams extends ListByResourceGroupParams {
  /** The name of the route filter. */
  routeFilterName: string;
  /** Expands referenced express route bgp peering resources (GET only). */
  expand?: string;
}

/** Parameters of the create-or-update route filter operation. */
export interface CreateRouteFilterParams extends RouteFilterParams {
  /** Parameters supplied to the create or update route filter operation. */
  body: RouteFilter;
}

/** Parameters of the update route filter operation. */
export interface UpdateRouteFilterParams extends RouteFilterParams {
  /** Parameters supplied to the update route filter operation. */
  body: PatchRouteFilter;
}

/** Parameters of the route filter rule list operation. */
export interface ListRulesParams extends RouteFilterParams {}

/** Parameters of the single route filter rule operations. */
export interface RouteFilterRuleParams extends RouteFilterParams {
  /** The name of the rule. */
  ruleName: string;
}

/** Parameters of the create-or-update route filter rule operation. */
export interface CreateRouteFilterRuleParams extends RouteFilterRuleParams {
  /** Parameters supplied to the create or update route filter rule operation. */
  body: RouteFilterRule;
}

/** Parameters of the update route filter rule operation. */
export interface UpdateRouteFilterRuleParams extends RouteFilterRuleParams {
  /** Parameters supplied to the update route filter rule operation. */
  body: PatchRouteFilterRule;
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
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NETWORK = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const RULES = `${RG}/{routeFilterName}/routeFilterRules`;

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

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

async function parseBody<T>(response: Response): Promise<T | undefined> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", response.status, text);
  }
}

async function parseError(response: Response): Promise<ApiError> {
  const text = await response.text();
  let parsed: unknown = text;
  if (text.length > 0) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = text;
    }
  }
  return new ApiError(`HTTP ${response.status}`, response.status, parsed);
}

/**
 * Typed client for the Azure Network route filter management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const filters = await client.routeFiltersList({ subscriptionId: "subid" });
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

  /** `GET` on the subscription-wide route filter collection. */
  async routeFiltersList(params: ListParams): Promise<RouteFilterListResult> {
    return this.json<RouteFilterListResult>(
      "GET",
      this.collectionPath(params.subscriptionId),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` on the resource-group scoped route filter collection. */
  async routeFiltersListByResourceGroup(
    params: ListByResourceGroupParams
  ): Promise<RouteFilterListResult> {
    return this.json<RouteFilterListResult>(
      "GET",
      this.rgCollectionPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` a single route filter. */
  async routeFiltersGet(params: RouteFilterParams): Promise<RouteFilter> {
    return this.json<RouteFilter>(
      "GET",
      this.itemPath(params),
      this.query(params, { $expand: params.expand }),
      undefined,
      params.signal
    );
  }

  /** `PUT` (create or update) a route filter. */
  async routeFiltersCreateOrUpdate(params: CreateRouteFilterParams): Promise<RouteFilter> {
    return this.json<RouteFilter>(
      "PUT",
      this.itemPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PATCH` (update) a route filter. */
  async routeFiltersUpdate(params: UpdateRouteFilterParams): Promise<RouteFilter> {
    return this.json<RouteFilter>(
      "PATCH",
      this.itemPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE` a route filter. */
  async routeFiltersDelete(params: RouteFilterParams): Promise<undefined> {
    return this.voidRequest("DELETE", this.itemPath(params), this.query(params), params.signal);
  }

  /** `GET` the rules of a route filter. */
  async routeFilterRulesListByRouteFilter(
    params: ListRulesParams
  ): Promise<RouteFilterRuleListResult> {
    return this.json<RouteFilterRuleListResult>(
      "GET",
      this.rulesCollectionPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET` a single route filter rule. */
  async routeFilterRulesGet(params: RouteFilterRuleParams): Promise<RouteFilterRule> {
    return this.json<RouteFilterRule>(
      "GET",
      this.rulePath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT` (create or update) a route filter rule. */
  async routeFilterRulesCreateOrUpdate(
    params: CreateRouteFilterRuleParams
  ): Promise<RouteFilterRule> {
    return this.json<RouteFilterRule>(
      "PUT",
      this.rulePath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PATCH` (update) a route filter rule. */
  async routeFilterRulesUpdate(params: UpdateRouteFilterRuleParams): Promise<RouteFilterRule> {
    return this.json<RouteFilterRule>(
      "PATCH",
      this.rulePath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE` a route filter rule. */
  async routeFilterRulesDelete(params: RouteFilterRuleParams): Promise<undefined> {
    return this.voidRequest("DELETE", this.rulePath(params), this.query(params), params.signal);
  }

  private collectionPath(subscriptionId: string): string {
    return NETWORK.replace("{subscriptionId}", encodeSegment(subscriptionId, "subscriptionId"));
  }

  private rgCollectionPath(params: ListByResourceGroupParams): string {
    return RG.replace("{subscriptionId}", encodeSegment(params.subscriptionId, "subscriptionId")).replace(
      "{resourceGroupName}",
      encodeSegment(params.resourceGroupName, "resourceGroupName")
    );
  }

  private itemPath(params: RouteFilterParams): string {
    return `${this.rgCollectionPath(params)}/${encodeSegment(params.routeFilterName, "routeFilterName")}`;
  }

  private rulesCollectionPath(params: RouteFilterParams): string {
    return RULES.replace(
      "{subscriptionId}",
      encodeSegment(params.subscriptionId, "subscriptionId")
    )
      .replace("{resourceGroupName}", encodeSegment(params.resourceGroupName, "resourceGroupName"))
      .replace("{routeFilterName}", encodeSegment(params.routeFilterName, "routeFilterName"));
  }

  private rulePath(params: RouteFilterRuleParams): string {
    return `${this.rulesCollectionPath(params)}/${encodeSegment(params.ruleName, "ruleName")}`;
  }

  private query(
    params: CommonParams,
    extra?: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    const parsed = await parseBody<T>(response);
    return parsed as T;
  }

  private async voidRequest(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined
  ): Promise<undefined> {
    await this.send(method, path, query, undefined, signal);
    return undefined;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const error = await parseError(response);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw error;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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

/** Status and headers returned by a raw request helper. */
export interface HeadResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
}

/** Reads the status and headers of a response without consuming its body twice. */
export function headResult(response: Response): HeadResult {
  return { status: response.status, headers: headerRecord(response.headers) };
}
