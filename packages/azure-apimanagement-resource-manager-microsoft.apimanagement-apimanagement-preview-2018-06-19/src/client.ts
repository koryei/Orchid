/**
 * Zero-dependency TypeScript SDK for the Azure API Management Caches API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-19`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP verbs used by the operations of this API. */
export type HttpMethod = "GET" | "HEAD" | "PUT" | "PATCH" | "DELETE";

/** Path of the cache collection. */
export const CACHES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches";

/** Path of a single cache entity. */
export const CACHE_PATH = `${CACHES_PATH}/{cacheId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CACHES_PATH, operationId: "Cache_ListByService" },
  { method: "HEAD", path: CACHE_PATH, operationId: "Cache_GetEntityTag" },
  { method: "GET", path: CACHE_PATH, operationId: "Cache_Get" },
  { method: "PUT", path: CACHE_PATH, operationId: "Cache_CreateOrUpdate" },
  { method: "PATCH", path: CACHE_PATH, operationId: "Cache_Update" },
  { method: "DELETE", path: CACHE_PATH, operationId: "Cache_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a Cache contract. */
export interface CacheProperties {
  /** Runtime connection string to cache. */
  readonly connectionString?: string;
  /** Cache description. */
  readonly description?: string;
  /** Original uri of entity in external system cache points to. */
  readonly resourceId?: string;
}

/** Cache details resource. */
export interface CacheContract {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type for API Management resource. */
  readonly type?: string;
  /** Properties of the Cache contract. */
  readonly properties?: CacheProperties;
}

/** Paged Caches list representation. */
export interface CacheList {
  /** Page values. */
  readonly value?: readonly CacheContract[];
  /** Next page link if any. */
  readonly nextLink?: string;
}

/** Entity tag returned by the HEAD operation. */
export interface EntityTag {
  /** Current entity state version from the `ETag` response header. */
  readonly etag: string | undefined;
}

/** Details of an error returned by the service. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Parameters shared by every operation. */
export interface RequestParams {
  /** Version of the API to be used with the client request. */
  readonly apiVersion?: string;
}

/** Parameters of `Cache_ListByService`. */
export interface ListCachesParams extends RequestParams {
  /** The name of the resource group. */
  readonly resourceGroupName: string;
  /** The name of the API Management service. */
  readonly serviceName: string;
  /** Number of records to return (minimum 1). */
  readonly top?: number;
  /** Number of records to skip (minimum 0). */
  readonly skip?: number;
}

/** Parameters of the operations addressing one cache. */
export interface CacheIdParams extends RequestParams {
  /** The name of the resource group. */
  readonly resourceGroupName: string;
  /** The name of the API Management service. */
  readonly serviceName: string;
  /** Cache identifier (`default` or a valid Azure region identifier). */
  readonly cacheId: string;
}

/** Parameters of `Cache_Delete` and `Cache_Update`. */
export interface ConditionalCacheIdParams extends CacheIdParams {
  /** ETag of the entity, or `*` for an unconditional operation. */
  readonly ifMatch: string;
}

/** Parameters of `Cache_GetEntityTag`. */
export type GetEntityTagParams = CacheIdParams;

/** Parameters of `Cache_Get`. */
export type GetCacheParams = CacheIdParams;

/** Parameters of `Cache_CreateOrUpdate`. */
export interface CreateOrUpdateCacheParams extends CacheIdParams {
  /** ETag of the entity, required when updating an existing entity. */
  readonly ifMatch?: string;
  /** Create or update parameters. */
  readonly body: CacheContract;
}

/** Parameters of `Cache_Update`. */
export interface UpdateCacheParams extends ConditionalCacheIdParams {
  /** Update parameters. */
  readonly body: CacheContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  readonly subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller abort signal forwarded to the request. */
  readonly signal?: AbortSignal;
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

/** Raw response data kept for header/status inspection. */
interface RawResult {
  readonly status: number;
  readonly etag: string | undefined;
  readonly data: unknown;
}

/** Extra request configuration of a single operation call. */
interface SendInit {
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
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

function segment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter ${name} must not be empty`);
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management Caches API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.cachesListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(key, value);
    });
  }

  /** `GET .../caches` (`Cache_ListByService`) - lists all external caches. */
  async cachesListByService(
    params: ListCachesParams,
    options: RequestOptions = {}
  ): Promise<CacheList> {
    const path = this.resolvePath(CACHES_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const result = await this.send(
      "GET",
      path,
      { "$top": params.top, "$skip": params.skip, "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
    return (result.data ?? {}) as CacheList;
  }

  /** `HEAD .../caches/{cacheId}` (`Cache_GetEntityTag`) - reads the entity tag. */
  async cachesGetEntityTag(params: GetEntityTagParams, options: RequestOptions = {}): Promise<EntityTag> {
    const result = await this.send("HEAD", this.cachePath(params), this.versionQuery(params), options);
    return { etag: result.etag };
  }

  /** `GET .../caches/{cacheId}` (`Cache_Get`) - gets one cache entity. */
  async cachesGet(params: GetCacheParams, options: RequestOptions = {}): Promise<CacheContract> {
    const result = await this.send("GET", this.cachePath(params), this.versionQuery(params), options);
    return (result.data ?? {}) as CacheContract;
  }

  /** `PUT .../caches/{cacheId}` (`Cache_CreateOrUpdate`) - creates or updates a cache. */
  async cachesCreateOrUpdate(
    params: CreateOrUpdateCacheParams,
    options: RequestOptions = {}
  ): Promise<CacheContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    const result = await this.send("PUT", this.cachePath(params), this.versionQuery(params), options, {
      body: params.body,
      headers,
    });
    return (result.data ?? {}) as CacheContract;
  }

  /** `PATCH .../caches/{cacheId}` (`Cache_Update`) - updates a cache entity. */
  async cachesUpdate(params: UpdateCacheParams, options: RequestOptions = {}): Promise<void> {
    await this.send("PATCH", this.cachePath(params), this.versionQuery(params), options, {
      body: params.body,
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `DELETE .../caches/{cacheId}` (`Cache_Delete`) - deletes a specific cache. */
  async cachesDelete(
    params: ConditionalCacheIdParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", this.cachePath(params), this.versionQuery(params), options, {
      headers: { "If-Match": params.ifMatch },
    });
  }

  private cachePath(params: CacheIdParams): string {
    return this.resolvePath(CACHE_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      cacheId: params.cacheId,
    });
  }

  private versionQuery(params: RequestParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async send(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    init: SendInit = {}
  ): Promise<RawResult> {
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
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag") ?? undefined, data: parsed };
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
