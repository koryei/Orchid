/**
 * Zero-dependency TypeScript SDK for the Azure API Management Cache API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-41`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CACHE_PATH = `${SERVICE_PATH}/caches`;
const CACHE_ID_PATH = `${CACHE_PATH}/{cacheId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CACHE_PATH, operationId: "Cache_ListByService" },
  { method: "HEAD", path: CACHE_ID_PATH, operationId: "Cache_GetEntityTag" },
  { method: "GET", path: CACHE_ID_PATH, operationId: "Cache_Get" },
  { method: "PUT", path: CACHE_ID_PATH, operationId: "Cache_CreateOrUpdate" },
  { method: "PATCH", path: CACHE_ID_PATH, operationId: "Cache_Update" },
  { method: "DELETE", path: CACHE_ID_PATH, operationId: "Cache_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Coordinates identifying the API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion: string;
}

/** An external Cache entity of an API Management service. */
export interface CacheContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: CacheProperties;
}

/** Properties of a Cache entity. */
export interface CacheProperties {
  readonly description?: string;
  readonly connectionString?: string;
  readonly useFromLocation?: string;
  readonly resourceId?: string;
}

/** Collection of Cache entities with paging metadata. */
export interface CacheCollection {
  readonly value?: readonly CacheContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Paging and filtering parameters for `caches.listByService`. */
export interface CacheListParams {
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Body accepted by `caches.createOrUpdate`. */
export interface CacheCreateOrUpdateParams {
  body: CacheContract;
  /** Optional ETag for optimistic concurrency. */
  ifMatch?: string;
}

/** Body accepted by `caches.update`. */
export interface CacheUpdateParams {
  body: CacheContract;
  /** Required ETag for optimistic concurrency. */
  ifMatch: string;
}

/** Per-call options shared by every operation. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Overrides the client-level subscription id. */
  subscriptionId?: string;
  /** Overrides the client-level resource group name. */
  resourceGroupName?: string;
  /** Overrides the client-level service name. */
  serviceName?: string;
  /** Overrides the client-level API version. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Default subscription id. */
  subscriptionId?: string;
  /** Default resource group name. */
  resourceGroupName?: string;
  /** Default API Management service name. */
  serviceName?: string;
  /** API version, defaults to `2023-09-01-preview`. */
  apiVersion?: string;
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

/** A decoded response body together with its response headers. */
export interface ApiResponse<T> {
  readonly data: T;
  readonly etag: string;
  readonly status: number;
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management Cache API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId, resourceGroupName, serviceName });
 * const caches = await client.caches.listByService({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly caches: CachesApi;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly options: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.options = options;
    this.caches = new CachesApi(this);
  }

  /** Resolved scope for one call, falling back to constructor defaults. */
  scope(call: RequestOptions): ServiceScope {
    return {
      subscriptionId: call.subscriptionId ?? this.options.subscriptionId ?? "",
      resourceGroupName: call.resourceGroupName ?? this.options.resourceGroupName ?? "",
      serviceName: call.serviceName ?? this.options.serviceName ?? "",
      apiVersion: call.apiVersion ?? this.options.apiVersion ?? DEFAULT_API_VERSION,
    };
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

  /** Executes one HTTP operation and returns the decoded body. */
  async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    call: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.sendDetailed<T>(method, path, query, body, call, extraHeaders);
    return response.data;
  }

  /** Executes one HTTP operation and keeps the response headers (ETag). */
  async sendDetailed<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    call: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 15_000);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return {
            data: parsed as T,
            etag: response.headers.get("ETag") ?? response.headers.get("etag") ?? "",
            status: response.status,
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < (this.options.maxRetries ?? 2)) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < (this.options.maxRetries ?? 2)) {
          await sleep((this.options.baseDelayMs ?? 50) * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private fetchFn(input: string | URL, init?: RequestInit): Promise<Response> {
    const impl = this.options.fetch ?? globalThis.fetch;
    return impl(input, init);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return (this.options.baseDelayMs ?? 50) * (attempt + 1);
  }
}

/** Cache entity operations of the API Management service. */
export class CachesApi {
  private readonly client: OrchidClient;

  constructor(client: OrchidClient) {
    this.client = client;
  }

  private path(call: RequestOptions, cacheId?: string): string {
    const scope = this.client.scope(call);
    const base = `${SERVICE_PATH.replace("{subscriptionId}", segment(scope.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(scope.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", segment(scope.serviceName, "serviceName"))}/caches`;
    return cacheId === undefined ? base : `${base}/${segment(cacheId, "cacheId")}`;
  }

  private query(call: RequestOptions): Record<string, QueryValue> {
    return { "api-version": this.client.scope(call).apiVersion };
  }

  /** `GET .../caches` — lists all external caches of the service. */
  async listByService(params: CacheListParams = {}, call: RequestOptions = {}): Promise<CacheCollection> {
    return this.client.send<CacheCollection>(
      "GET",
      this.path(call),
      { ...this.query(call), $top: params.top, $skip: params.skip },
      undefined,
      call
    );
  }

  /** `HEAD .../caches/{cacheId}` — returns the entity tag of a cache. */
  async getEntityTag(cacheId: string, call: RequestOptions = {}): Promise<string> {
    const response = await this.client.sendDetailed<undefined>(
      "HEAD",
      this.path(call, cacheId),
      this.query(call),
      undefined,
      call
    );
    return response.etag;
  }

  /** `GET .../caches/{cacheId}` — returns one cache entity. */
  async get(cacheId: string, call: RequestOptions = {}): Promise<CacheContract> {
    return this.client.send<CacheContract>("GET", this.path(call, cacheId), this.query(call), undefined, call);
  }

  /** `GET .../caches/{cacheId}` including the response ETag. */
  async getWithMeta(cacheId: string, call: RequestOptions = {}): Promise<ApiResponse<CacheContract>> {
    return this.client.sendDetailed<CacheContract>(
      "GET",
      this.path(call, cacheId),
      this.query(call),
      undefined,
      call
    );
  }

  /** `PUT .../caches/{cacheId}` — creates or updates a cache. */
  async createOrUpdate(
    cacheId: string,
    params: CacheCreateOrUpdateParams,
    call: RequestOptions = {}
  ): Promise<CacheContract> {
    return this.client.send<CacheContract>(
      "PUT",
      this.path(call, cacheId),
      this.query(call),
      params.body,
      call,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../caches/{cacheId}` — updates a cache. */
  async update(cacheId: string, params: CacheUpdateParams, call: RequestOptions = {}): Promise<CacheContract> {
    return this.client.send<CacheContract>(
      "PATCH",
      this.path(call, cacheId),
      this.query(call),
      params.body,
      call,
      { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE .../caches/{cacheId}` — deletes a cache. */
  async delete(cacheId: string, ifMatch: string, call: RequestOptions = {}): Promise<void> {
    await this.client.send<undefined>(
      "DELETE",
      this.path(call, cacheId),
      this.query(call),
      undefined,
      call,
      { "If-Match": ifMatch }
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
