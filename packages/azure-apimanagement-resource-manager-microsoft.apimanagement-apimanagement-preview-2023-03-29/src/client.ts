/**
 * Zero-dependency TypeScript SDK for the Azure API Management Cache Resource
 * Provider (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-29`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches",
    operationId: "Cache_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches/{cacheId}",
    operationId: "Cache_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches/{cacheId}",
    operationId: "Cache_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches/{cacheId}",
    operationId: "Cache_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches/{cacheId}",
    operationId: "Cache_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches/{cacheId}",
    operationId: "Cache_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of the Cache contract. */
export interface CacheContractProperties {
  /** Runtime connection string used by the cache, for example `name.redis.cache.windows.net:6380,password=...,ssl=True`. */
  readonly connectionString?: string;
  /** Shows if cache description is encrypted. */
  readonly description?: string;
  /** If the value is `true`, the cache is used from the default (built-in) gateway. */
  readonly useFromLocation?: string;
  /** The resource ID of the Redis cache in Azure. */
  readonly resourceId?: string;
}

/** Cache details. */
export interface CacheContract extends Resource {
  readonly properties?: CacheContractProperties;
}

/** The response of the list cache operation. */
export interface CacheCollection {
  readonly nextLink?: string;
  readonly value?: readonly CacheContract[];
}

/** Cache update parameters. */
export interface CacheUpdateParameters {
  readonly properties?: CacheContractProperties;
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

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single cache entity. */
export interface CacheParams extends ServiceParams {
  readonly cacheId: string;
}

/** Optional paging parameters for the cache list operation. */
export interface CacheListParams extends ServiceParams {
  readonly top?: number;
  readonly skip?: number;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Conditional create-or-update payload. */
export interface CacheUpsertParams extends CacheParams {
  readonly body: CacheContract;
  /** `If-Match` precondition; omit for an unconditional create. */
  readonly ifMatch?: string;
}

/** Conditional update payload. */
export interface CacheUpdateParams extends CacheParams {
  readonly body: CacheUpdateParameters;
  /** `If-Match` precondition (required by the OpenAPI document). */
  readonly ifMatch: string;
}

/** Conditional delete parameters. */
export interface CacheDeleteParams extends CacheParams {
  /** `If-Match` precondition (required by the OpenAPI document). */
  readonly ifMatch: string;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CACHES_PATH = `${SERVICE_BASE}/caches`;
const CACHE_PATH = `${CACHES_PATH}/{cacheId}`;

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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function cachePathParams(params: CacheParams): Record<string, PathValue> {
  return { ...servicePathParams(params), cacheId: params.cacheId };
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
 * Typed client for the Azure API Management Cache Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const caches = await client.cacheListByService({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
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

  /** `GET .../caches` — lists a collection of all external Caches in the service instance. */
  async cacheListByService(params: CacheListParams, options: RequestOptions = {}): Promise<CacheCollection> {
    const response = await this.request<CacheCollection>(
      "GET",
      CACHES_PATH,
      servicePathParams(params),
      optionalQuery({ "$top": params.top, "$skip": params.skip }),
      options
    );
    return response.data;
  }

  /** `HEAD .../caches/{cacheId}` — gets the entity state (ETag) version of the Cache. */
  async cacheGetEntityTag(params: CacheParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", CACHE_PATH, cachePathParams(params), {}, options);
    return { etag: response.etag };
  }

  /** `GET .../caches/{cacheId}` — gets the details of the Cache specified by its identifier. */
  async cacheGet(params: CacheParams, options: RequestOptions = {}): Promise<CacheContract> {
    const response = await this.request<CacheContract>("GET", CACHE_PATH, cachePathParams(params), {}, options);
    return response.data;
  }

  /** `PUT .../caches/{cacheId}` — creates or updates an External Cache. */
  async cacheCreateOrUpdate(params: CacheUpsertParams, options: RequestOptions = {}): Promise<CacheContract> {
    const response = await this.request<CacheContract>(
      "PUT",
      CACHE_PATH,
      cachePathParams(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
    return response.data;
  }

  /** `PATCH .../caches/{cacheId}` — updates the details of the cache specified by its identifier. */
  async cacheUpdate(params: CacheUpdateParams, options: RequestOptions = {}): Promise<CacheContract> {
    const response = await this.request<CacheContract>(
      "PATCH",
      CACHE_PATH,
      cachePathParams(params),
      {},
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
    return response.data;
  }

  /** `DELETE .../caches/{cacheId}` — deletes a specific Cache. */
  async cacheDelete(params: CacheDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", CACHE_PATH, cachePathParams(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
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
    body?: unknown,
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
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
