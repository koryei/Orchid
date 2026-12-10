/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filters API
 * (`apisguru-apis-azure.com-network-routefilter-2018-06-01-swagger`).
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

/** Route filter rule properties. */
export interface RouteFilterRuleProperties {
  access?: "Allow" | "Deny";
  communities?: string[];
  provisioningState?: string;
  routeFilterRuleType?: "Community";
}

/** Route filter rule resource. */
export interface RouteFilterRule {
  id?: string;
  name?: string;
  location?: string;
  etag?: string;
  properties?: RouteFilterRuleProperties;
}

/** Route filter properties. */
export interface RouteFilterProperties {
  peerings?: unknown[];
  provisioningState?: string;
  rules?: RouteFilterRule[];
}

/** Route filter resource. */
export interface RouteFilter {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: RouteFilterProperties;
}

/** Paged list of route filters. */
export interface RouteFilterListResult {
  value?: RouteFilter[];
  nextLink?: string;
}

/** Paged list of route filter rules. */
export interface RouteFilterRuleListResult {
  value?: RouteFilterRule[];
  nextLink?: string;
}

/** Writable route filter properties. */
export interface RouteFilterPropertiesInput {
  rules?: RouteFilterRuleInput[];
}

/** Body accepted by `PATCH` route filter. */
export interface RouteFilterPatch {
  tags?: Record<string, string>;
  properties?: RouteFilterPropertiesInput;
}

/** Body accepted by `PUT` route filter. */
export interface RouteFilterInput extends RouteFilterPatch {
  location: string;
}

/** Writable route filter rule properties. */
export interface RouteFilterRulePropertiesInput {
  access: "Allow" | "Deny";
  routeFilterRuleType: "Community";
  communities: string[];
}

/** Body accepted by `PATCH` route filter rule. */
export interface RouteFilterRulePatch {
  properties?: RouteFilterRulePropertiesInput;
}

/** Body accepted by `PUT` route filter rule. */
export interface RouteFilterRuleInput extends RouteFilterRulePatch {
  name?: string;
  location?: string;
}

/** Constructor options for {@link RouteFilterClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription credentials (sent as a bearer token). */
  accessToken?: string;
  /** `api-version` query parameter, defaults to `2018-06-01`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum long-running-operation polls after an HTTP 202 (default 20). */
  maxPolls?: number;
  /** Delay between long-running-operation polls in milliseconds (default 50). */
  pollIntervalMs?: number;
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * const client = new RouteFilterClient({ accessToken: process.env.AZURE_TOKEN });
 * const filters = await client.listByResourceGroup("sub-id", "rg1");
 */
export class RouteFilterClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxPolls: number;
  private readonly pollIntervalMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxPolls = options.maxPolls ?? 20;
    this.pollIntervalMs = options.pollIntervalMs ?? 50;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters` */
  async list(subscriptionId: string, options: RequestOptions = {}): Promise<RouteFilterListResult> {
    return this.send<RouteFilterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters` */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.send<RouteFilterListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}` */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.send<RouteFilter>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName },
      { "$expand": expand },
      undefined,
      options
    );
  }

  /** `PUT .../routeFilters/{routeFilterName}` */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    body: RouteFilterInput,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.send<RouteFilter>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../routeFilters/{routeFilterName}` */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    body: RouteFilterPatch,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.send<RouteFilter>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../routeFilters/{routeFilterName}` */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      { subscriptionId, resourceGroupName, routeFilterName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../routeFilters/{routeFilterName}/routeFilterRules` */
  async listRules(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    return this.send<RouteFilterRuleListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      { subscriptionId, resourceGroupName, routeFilterName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../routeFilterRules/{ruleName}` */
  async getRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.send<RouteFilterRule>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../routeFilterRules/{ruleName}` */
  async createOrUpdateRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: RouteFilterRuleInput,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.send<RouteFilterRule>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../routeFilterRules/{ruleName}` */
  async updateRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: RouteFilterRulePatch,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.send<RouteFilterRule>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../routeFilterRules/{ruleName}` */
  async deleteRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      { subscriptionId, resourceGroupName, routeFilterName, ruleName },
      {},
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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

        if (response.status === 202) {
          const location = response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location");
          await response.text();
          if (location === null) {
            return undefined as unknown as T;
          }
          return await this.poll<T>(location, options);
        }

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

  private async poll<T>(location: string, options: RequestOptions): Promise<T> {
    const base = new URL(this.baseUrl);
    const target = new URL(location, base);
    if (target.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (let index = 0; index < this.maxPolls; index += 1) {
      const response = await this.fetchFn(target, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: options.signal,
      });
      const text = await response.text();
      if (response.status === 202) {
        await sleep(this.pollIntervalMs);
        continue;
      }
      if (response.ok) {
        return parseBody(text, false) as T;
      }
      throw new ApiError(`HTTP ${response.status} while polling ${target.pathname}`, response.status, parseBody(text, false));
    }
    throw new Error(`Long-running operation did not finish after ${this.maxPolls} polls`);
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
