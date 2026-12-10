/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filter API
 * (`apisguru-apis-azure.com-network-routefilter-2017-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Route Filter OpenAPI document. */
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

/** Properties of a route filter rule. */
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
  readonly tags?: Readonly<Record<string, string>>;
}

/** Route Filter Resource properties. */
export interface RouteFilterPropertiesFormat {
  readonly peerings?: readonly SubResource[];
  readonly provisioningState?: string;
  readonly rules?: readonly RouteFilterRule[];
}

/** Route Filter Resource. */
export interface RouteFilter extends Resource {
  readonly etag?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Response for the list route filters call. */
export interface RouteFilterListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilter[];
}

/** Response for the list route filter rules call. */
export interface RouteFilterRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RouteFilterRule[];
}

/** Patch payload for a route filter rule. */
export interface PatchRouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Patch payload for a route filter. */
export interface PatchRouteFilter extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Constructor options for {@link RouteFilterClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-10-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Parameters accepted by {@link RouteFilterClient.getRouteFilter}. */
export interface GetRouteFilterParams {
  /** Expands referenced express route bgp peering resources. */
  readonly expand?: string;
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
const DEFAULT_API_VERSION = "2017-10-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Network Route Filter management API.
 *
 * @example
 * const client = new RouteFilterClient({ token: process.env.AZURE_TOKEN });
 * const filters = await client.listRouteFilters("subid");
 */
export class RouteFilterClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` - lists all route filters in a subscription. */
  async listRouteFilters(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters", {
      subscriptionId,
    });
    return this.send<RouteFilterListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` - lists route filters in a resource group. */
  async listRouteFiltersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      { subscriptionId, resourceGroupName }
    );
    return this.send<RouteFilterListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` - deletes a route filter. */
  async deleteRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` - gets a route filter. */
  async getRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    params: GetRouteFilterParams = {},
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName }
    );
    return this.send<RouteFilter>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` - updates a route filter. */
  async updateRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    body: PatchRouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName }
    );
    return this.send<RouteFilter>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}` - creates or updates a route filter. */
  async createOrUpdateRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    body: RouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName }
    );
    return this.send<RouteFilter>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules` - lists rules in a route filter. */
  async listRouteFilterRules(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      { subscriptionId, resourceGroupName, routeFilterName }
    );
    return this.send<RouteFilterRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../routeFilterRules/{ruleName}` - deletes a rule from a route filter. */
  async deleteRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../routeFilterRules/{ruleName}` - gets the specified rule from a route filter. */
  async getRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName }
    );
    return this.send<RouteFilterRule>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../routeFilterRules/{ruleName}` - updates a route in the specified route filter. */
  async updateRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: PatchRouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName }
    );
    return this.send<RouteFilterRule>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../routeFilterRules/{ruleName}` - creates or updates a route in the specified route filter. */
  async createOrUpdateRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: RouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName }
    );
    return this.send<RouteFilterRule>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new RouteFilterClient(options)`. */
export function createClient(options: ClientOptions = {}): RouteFilterClient {
  return new RouteFilterClient(options);
}
