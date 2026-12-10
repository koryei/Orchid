/**
 * Zero-dependency TypeScript SDK for the Azure API Management Cache API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-26`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CACHES = `${SERVICE_BASE}/caches`;
const CACHE_BY_ID = `${CACHES}/{cacheId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CACHES, operationId: "Cache_ListByService" },
  { method: "HEAD", path: CACHE_BY_ID, operationId: "Cache_GetEntityTag" },
  { method: "GET", path: CACHE_BY_ID, operationId: "Cache_Get" },
  { method: "PUT", path: CACHE_BY_ID, operationId: "Cache_CreateOrUpdate" },
  { method: "PATCH", path: CACHE_BY_ID, operationId: "Cache_Update" },
  { method: "DELETE", path: CACHE_BY_ID, operationId: "Cache_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Cache contract (create/update payload and response body). */
export interface CacheContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: CacheContractProperties;
}

/** Cache entity properties. */
export interface CacheContractProperties {
  readonly connectionString: string;
  readonly description?: string;
  readonly resourceId?: string;
  readonly useFromLocation: string;
}

/** Parameters accepted by the cache update operation. */
export interface CacheUpdateParameters {
  readonly properties?: Partial<CacheContractProperties>;
}

/** Paged collection of caches. */
export interface CacheCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly CacheContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
  /** `If-Match` entity tag for conditional writes. */
  ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for the paged cache listing. */
export interface CacheListParams extends ServiceParams {
  top?: number;
  skip?: number;
}

/** Parameters identifying a single cache. */
export interface CacheParams extends ServiceParams {
  cacheId: string;
}

/** Result of a HEAD probe: the opaque `ETag` header value. */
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Typed client for the Azure API Management Cache API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const caches = await client.cacheListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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

  /** `GET .../service/{serviceName}/caches` — lists all external caches. */
  async cacheListByService(
    params: CacheListParams,
    options: RequestOptions = {}
  ): Promise<CacheCollection> {
    const { body } = await this.send<CacheCollection>(
      "GET",
      CACHES,
      this.servicePath(params),
      { $top: params.top, $skip: params.skip },
      options
    );
    return body;
  }

  /** `HEAD .../caches/{cacheId}` — reads the entity tag of a cache. */
  async cacheGetEntityTag(params: CacheParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const { etag } = await this.send("HEAD", CACHE_BY_ID, this.cachePath(params), {}, options);
    return { etag };
  }

  /** `GET .../caches/{cacheId}` — gets one cache. */
  async cacheGet(params: CacheParams, options: RequestOptions = {}): Promise<CacheContract> {
    const { body } = await this.send<CacheContract>(
      "GET",
      CACHE_BY_ID,
      this.cachePath(params),
      {},
      options
    );
    return body;
  }

  /** `PUT .../caches/{cacheId}` — creates or updates a cache. */
  async cacheCreateOrUpdate(
    params: CacheParams,
    body: CacheContract,
    options: RequestOptions = {}
  ): Promise<CacheContract> {
    const result = await this.send<CacheContract>(
      "PUT",
      CACHE_BY_ID,
      this.cachePath(params),
      {},
      options,
      body
    );
    return result.body;
  }

  /** `PATCH .../caches/{cacheId}` — updates a cache. */
  async cacheUpdate(
    params: CacheParams,
    body: CacheUpdateParameters,
    options: RequestOptions = {}
  ): Promise<CacheContract> {
    const result = await this.send<CacheContract>(
      "PATCH",
      CACHE_BY_ID,
      this.cachePath(params),
      {},
      options,
      body
    );
    return result.body;
  }

  /** `DELETE .../caches/{cacheId}` — deletes a cache. */
  async cacheDelete(params: CacheParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", CACHE_BY_ID, this.cachePath(params), {}, options);
  }

  private servicePath(params: ServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private cachePath(params: CacheParams): Record<string, PathValue> {
    return { ...this.servicePath(params), cacheId: params.cacheId };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<{ body: T; etag: string | null }> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (options.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { body: parsed as T, etag: response.headers.get("ETag") };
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
