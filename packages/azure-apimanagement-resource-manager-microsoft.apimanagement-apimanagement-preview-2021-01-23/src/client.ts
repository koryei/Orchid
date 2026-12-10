/**
 * Zero-dependency TypeScript SDK for the Azure API Management Cache API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-23`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CACHES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/caches";
const CACHE = `${CACHES}/{cacheId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CACHES, operationId: "Cache_ListByService" },
  { method: "HEAD", path: CACHE, operationId: "Cache_GetEntityTag" },
  { method: "GET", path: CACHE, operationId: "Cache_Get" },
  { method: "PUT", path: CACHE, operationId: "Cache_CreateOrUpdate" },
  { method: "PATCH", path: CACHE, operationId: "Cache_Update" },
  { method: "DELETE", path: CACHE, operationId: "Cache_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** External cache configuration returned by the service. */
export interface CacheProperties {
  readonly description?: string;
  readonly connectionString?: string;
  readonly useFromLocation?: string;
  readonly resourceId?: string;
}

/** External cache entity. */
export interface CacheContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: CacheProperties;
}

/** Paged collection of cache entities. */
export interface CacheCollection {
  readonly value?: readonly CacheContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Update payload for the PATCH operation. */
export interface CacheUpdateParameters {
  readonly properties?: CacheProperties;
}

/** Identifiers addressing an API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Identifiers addressing one cache entity. */
export interface CacheScope extends ServiceScope {
  cacheId: string;
}

/** Paging parameters for the list operation. */
export interface ListOptions {
  top?: number;
  skip?: number;
}

/** Constructor options for {@link CacheClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2021-01-01-preview`). */
  apiVersion?: string;
  /** Bearer token or async token provider (Azure AD OAuth2). */
  accessToken?: string | (() => Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Result of a request that exposes the `ETag` response header. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Map of path-template placeholders to their encoded values. */
type PathParams = Readonly<Record<string, string>>;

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
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

interface SendOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

interface SendResult<T> {
  data: T;
  etag: string | null;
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function serviceParams(scope: ServiceScope): PathParams {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function cacheParams(scope: CacheScope): PathParams {
  return { ...serviceParams(scope), cacheId: scope.cacheId };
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

function ifMatchHeader(ifMatch: string | undefined): Record<string, string> {
  return ifMatch === undefined ? {} : { "If-Match": ifMatch };
}

/**
 * Typed client for the Azure API Management Cache API.
 *
 * @example
 * const client = new CacheClient({ accessToken: process.env.AZURE_TOKEN });
 * const caches = await client.listByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class CacheClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | (() => Promise<string>) | undefined;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /caches` — list every external cache of the service instance. */
  async listByService(
    scope: ServiceScope,
    options: ListOptions & RequestOptions = {}
  ): Promise<CacheCollection> {
    const result = await this.send<CacheCollection>("GET", fillPath(CACHES, serviceParams(scope)), {
      query: { $top: options.top, $skip: options.skip },
      signal: options.signal,
    });
    return result.data;
  }

  /** `HEAD /caches/{cacheId}` — read the entity tag of a cache. */
  async getEntityTag(scope: CacheScope, options: RequestOptions = {}): Promise<EntityTagResult> {
    const result = await this.send<undefined>("HEAD", fillPath(CACHE, cacheParams(scope)), {
      signal: options.signal,
    });
    return { etag: result.etag };
  }

  /** `GET /caches/{cacheId}` — fetch one cache entity. */
  async get(scope: CacheScope, options: RequestOptions = {}): Promise<CacheContract> {
    const result = await this.send<CacheContract>("GET", fillPath(CACHE, cacheParams(scope)), {
      signal: options.signal,
    });
    return result.data;
  }

  /** `PUT /caches/{cacheId}` — create or replace a cache entity. */
  async createOrUpdate(
    scope: CacheScope,
    body: CacheContract,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<CacheContract> {
    const result = await this.send<CacheContract>("PUT", fillPath(CACHE, cacheParams(scope)), {
      body,
      headers: ifMatchHeader(options.ifMatch),
      signal: options.signal,
    });
    return result.data;
  }

  /** `PATCH /caches/{cacheId}` — update a cache entity (requires `If-Match`). */
  async update(
    scope: CacheScope,
    body: CacheUpdateParameters,
    options: RequestOptions & { ifMatch: string }
  ): Promise<CacheContract> {
    const result = await this.send<CacheContract>("PATCH", fillPath(CACHE, cacheParams(scope)), {
      body,
      headers: { "If-Match": options.ifMatch },
      signal: options.signal,
    });
    return result.data;
  }

  /** `DELETE /caches/{cacheId}` — delete a cache entity (requires `If-Match`). */
  async remove(scope: CacheScope, options: RequestOptions & { ifMatch: string }): Promise<void> {
    await this.send<undefined>("DELETE", fillPath(CACHE, cacheParams(scope)), {
      headers: { "If-Match": options.ifMatch },
      signal: options.signal,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return this.accessToken();
    }
    return this.accessToken;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<SendResult<T>> {
    const url = this.buildUrl(path, options.query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { data: parsed as T, etag: response.headers.get("ETag") };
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

/** Convenience factory mirroring `new CacheClient(options)`. */
export function createClient(options: ClientOptions = {}): CacheClient {
  return new CacheClient(options);
}
