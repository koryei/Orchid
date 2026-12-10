/**
 * Zero-dependency TypeScript SDK for Azure API Management (2021-12-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Service scope shared by every operation. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Resource scope for developer portal content types. */
export interface ContentTypeScope extends ServiceScope {
  readonly contentTypeId: string;
}

/** Resource scope for developer portal content items. */
export interface ContentItemScope extends ContentTypeScope {
  readonly contentItemId: string;
}

/** Free-form JSON object returned by the management plane. */
export type JsonObject = Record<string, unknown>;

/** Paged collection envelope used by list operations. */
export interface Collection<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Body plus entity tag returned by create-or-update operations. */
export interface EntityResult<T> {
  readonly etag: string | null;
  readonly data: T;
}

/** Developer portal content type contract. */
export interface ContentTypeContract extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JsonObject;
}

/** Developer portal content item contract. */
export interface ContentItemContract extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JsonObject;
}

/** Azure API Management error payload. */
export interface ErrorResponse extends JsonObject {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2021-12-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
  /** Optional `If-Match` header (entity tag) for conditional requests. */
  ifMatch?: string;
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

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CONTENT_TYPE_PATH = `${SERVICE_PATH}/contentTypes`;

const CONTENT_ITEM_PATH = `${CONTENT_TYPE_PATH}/{contentTypeId}/contentItems`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONTENT_TYPE_PATH, operationId: "ContentType_ListByService" },
  { method: "GET", path: `${CONTENT_TYPE_PATH}/{contentTypeId}`, operationId: "ContentType_Get" },
  { method: "PUT", path: `${CONTENT_TYPE_PATH}/{contentTypeId}`, operationId: "ContentType_CreateOrUpdate" },
  { method: "DELETE", path: `${CONTENT_TYPE_PATH}/{contentTypeId}`, operationId: "ContentType_Delete" },
  { method: "GET", path: CONTENT_ITEM_PATH, operationId: "ContentItem_ListByService" },
  { method: "HEAD", path: `${CONTENT_ITEM_PATH}/{contentItemId}`, operationId: "ContentItem_GetEntityTag" },
  { method: "GET", path: `${CONTENT_ITEM_PATH}/{contentItemId}`, operationId: "ContentItem_Get" },
  { method: "PUT", path: `${CONTENT_ITEM_PATH}/{contentItemId}`, operationId: "ContentItem_CreateOrUpdate" },
  { method: "DELETE", path: `${CONTENT_ITEM_PATH}/{contentItemId}`, operationId: "ContentItem_Delete" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestConfig {
  readonly method: string;
  readonly path: string;
  readonly pathParams: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
}

interface ResponseResult<T> {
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function decode<T>(text: string, ok: boolean): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text as unknown as T;
  }
}

function scopeParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

/**
 * Typed client for the Azure API Management management plane.
 *
 * @example
 * const client = new ApiManagementClient({ bearerToken: process.env.AZURE_TOKEN });
 * const types = await client.listContentTypes({ subscriptionId, resourceGroupName, serviceName });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = expandPath(path, pathParams);
    const url = new URL(`${base}${expanded.startsWith("/") ? expanded : `/${expanded}`}`);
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

  /** `GET contentTypes` — lists the developer portal content types. */
  async listContentTypes(scope: ServiceScope, options: RequestOptions = {}): Promise<Collection<ContentTypeContract>> {
    const result = await this.send<Collection<ContentTypeContract>>({
      method: "GET",
      path: CONTENT_TYPE_PATH,
      pathParams: scopeParams(scope),
      options,
    });
    return result.data;
  }

  /** `GET contentTypes/{contentTypeId}` — gets one content type. */
  async getContentType(
    scope: ContentTypeScope,
    options: RequestOptions = {}
  ): Promise<EntityResult<ContentTypeContract>> {
    const result = await this.send<ContentTypeContract>({
      method: "GET",
      path: `${CONTENT_TYPE_PATH}/{contentTypeId}`,
      pathParams: { ...scopeParams(scope), contentTypeId: scope.contentTypeId },
      options,
    });
    return { etag: result.etag, data: result.data };
  }

  /** `PUT contentTypes/{contentTypeId}` — creates or updates a content type. */
  async createOrUpdateContentType(
    scope: ContentTypeScope,
    body: ContentTypeContract,
    options: RequestOptions = {}
  ): Promise<EntityResult<ContentTypeContract>> {
    const result = await this.send<ContentTypeContract>({
      method: "PUT",
      path: `${CONTENT_TYPE_PATH}/{contentTypeId}`,
      pathParams: { ...scopeParams(scope), contentTypeId: scope.contentTypeId },
      body,
      options,
    });
    return { etag: result.etag, data: result.data };
  }

  /** `DELETE contentTypes/{contentTypeId}` — removes a content type. */
  async deleteContentType(scope: ContentTypeScope, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>({
      method: "DELETE",
      path: `${CONTENT_TYPE_PATH}/{contentTypeId}`,
      pathParams: { ...scopeParams(scope), contentTypeId: scope.contentTypeId },
      options: { ...options, ifMatch },
    });
  }

  /** `GET contentTypes/{contentTypeId}/contentItems` — lists content items. */
  async listContentItems(
    scope: ContentTypeScope,
    options: RequestOptions = {}
  ): Promise<Collection<ContentItemContract>> {
    const result = await this.send<Collection<ContentItemContract>>({
      method: "GET",
      path: CONTENT_ITEM_PATH,
      pathParams: { ...scopeParams(scope), contentTypeId: scope.contentTypeId },
      options,
    });
    return result.data;
  }

  /** `HEAD contentItems/{contentItemId}` — returns the entity tag of a content item. */
  async getContentItemEntityTag(scope: ContentItemScope, options: RequestOptions = {}): Promise<string | null> {
    const result = await this.send<undefined>({
      method: "HEAD",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      pathParams: {
        ...scopeParams(scope),
        contentTypeId: scope.contentTypeId,
        contentItemId: scope.contentItemId,
      },
      options,
    });
    return result.etag;
  }

  /** `GET contentItems/{contentItemId}` — gets one content item. */
  async getContentItem(
    scope: ContentItemScope,
    options: RequestOptions = {}
  ): Promise<EntityResult<ContentItemContract>> {
    const result = await this.send<ContentItemContract>({
      method: "GET",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      pathParams: {
        ...scopeParams(scope),
        contentTypeId: scope.contentTypeId,
        contentItemId: scope.contentItemId,
      },
      options,
    });
    return { etag: result.etag, data: result.data };
  }

  /** `PUT contentItems/{contentItemId}` — creates or updates a content item. */
  async createOrUpdateContentItem(
    scope: ContentItemScope,
    body: ContentItemContract,
    options: RequestOptions = {}
  ): Promise<EntityResult<ContentItemContract>> {
    const result = await this.send<ContentItemContract>({
      method: "PUT",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      pathParams: {
        ...scopeParams(scope),
        contentTypeId: scope.contentTypeId,
        contentItemId: scope.contentItemId,
      },
      body,
      options,
    });
    return { etag: result.etag, data: result.data };
  }

  /** `DELETE contentItems/{contentItemId}` — removes a content item. */
  async deleteContentItem(scope: ContentItemScope, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>({
      method: "DELETE",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      pathParams: {
        ...scopeParams(scope),
        contentTypeId: scope.contentTypeId,
        contentItemId: scope.contentItemId,
      },
      options: { ...options, ifMatch },
    });
  }

  private async send<T>(config: RequestConfig): Promise<ResponseResult<T>> {
    const url = this.buildUrl(config.path, config.pathParams, config.query);
    const method = config.method;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.bearerToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (config.options?.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(config.options.ifMatch));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = method === "HEAD" ? "" : await response.text();
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: decode<T>(text, true) };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${config.path}`, response.status, decode<unknown>(text, false));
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
        config.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${config.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
