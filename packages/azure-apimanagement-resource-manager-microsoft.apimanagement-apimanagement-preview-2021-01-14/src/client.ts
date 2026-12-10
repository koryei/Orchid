/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-14`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes",
    operationId: "ContentType_ListByService",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
    operationId: "ContentType_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
    operationId: "ContentType_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
    operationId: "ContentType_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems",
    operationId: "ContentItem_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
    operationId: "ContentItem_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
    operationId: "ContentItem_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
    operationId: "ContentItem_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
    operationId: "ContentItem_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure API Management resource path segments shared by every operation. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query value (default `2021-01-01-preview`). */
  apiVersion?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by the content type operations. */
export interface ContentTypeParams extends ServiceScope {
  contentTypeId: string;
}

/** Parameters accepted by the content item operations. */
export interface ContentItemParams extends ContentTypeParams {
  contentItemId: string;
}

/** Developer portal content type contract (subset of the Azure schema). */
export interface ContentTypeContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Developer portal content item contract (subset of the Azure schema). */
export interface ContentItemContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged collection returned by list operations. */
export interface PagedCollection<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly etag: string | null;

  constructor(message: string, status: number, body: unknown, etag: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.etag = etag;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure API Management REST API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const types = await client.contentTypeListByService({ subscriptionId, resourceGroupName, serviceName });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute `{name}` placeholders in an OpenAPI path template. */
  static fillPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
      const value = params[rawName];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${rawName}`);
      }
      return sanitizeSegment(value, rawName);
    });
  }

  private scopePath(scope: ServiceScope): string {
    return OrchidClient.fillPath(SERVICE_ROOT, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    });
  }

  private contentTypePath(params: ContentTypeParams): string {
    return `${this.scopePath(params)}/contentTypes/${sanitizeSegment(params.contentTypeId, "contentTypeId")}`;
  }

  private contentItemPath(params: ContentItemParams): string {
    return `${this.contentTypePath(params)}/contentItems/${sanitizeSegment(params.contentItemId, "contentItemId")}`;
  }

  /** `GET` content types of the service (Developer portal content types). */
  async contentTypeListByService(
    params: ServiceScope,
    options: RequestOptions = {}
  ): Promise<PagedCollection<ContentTypeContract>> {
    return this.request<PagedCollection<ContentTypeContract>>(
      "GET",
      `${this.scopePath(params)}/contentTypes`,
      {},
      options
    );
  }

  /** `GET` a single content type by identifier. */
  async contentTypeGet(
    params: ContentTypeParams,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    return this.request<ContentTypeContract>("GET", this.contentTypePath(params), {}, options);
  }

  /** `PUT` create or update a content type (`If-Match` optional). */
  async contentTypeCreateOrUpdate(
    params: ContentTypeParams,
    body: ContentTypeContract,
    etag?: string,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    return this.request<ContentTypeContract>(
      "PUT",
      this.contentTypePath(params),
      {},
      options,
      body,
      etag
    );
  }

  /** `DELETE` a content type (`If-Match` required by the service). */
  async contentTypeDelete(
    params: ContentTypeParams,
    etag: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", this.contentTypePath(params), {}, options, undefined, etag);
  }

  /** `GET` content items belonging to a content type. */
  async contentItemListByService(
    params: ContentTypeParams,
    options: RequestOptions = {}
  ): Promise<PagedCollection<ContentItemContract>> {
    return this.request<PagedCollection<ContentItemContract>>(
      "GET",
      `${this.contentTypePath(params)}/contentItems`,
      {},
      options
    );
  }

  /** `HEAD` the entity tag of a content item (`ETag` response header). */
  async contentItemGetEntityTag(params: ContentItemParams, options: RequestOptions = {}): Promise<string | null> {
    const meta = await this.requestRaw("HEAD", this.contentItemPath(params), {}, options);
    return meta.etag;
  }

  /** `GET` a single content item by identifier. */
  async contentItemGet(
    params: ContentItemParams,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    return this.request<ContentItemContract>("GET", this.contentItemPath(params), {}, options);
  }

  /** `PUT` create or update a content item (`If-Match` optional). */
  async contentItemCreateOrUpdate(
    params: ContentItemParams,
    body: ContentItemContract,
    etag?: string,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    return this.request<ContentItemContract>(
      "PUT",
      this.contentItemPath(params),
      {},
      options,
      body,
      etag
    );
  }

  /** `DELETE` a content item (`If-Match` required by the service). */
  async contentItemDelete(
    params: ContentItemParams,
    etag: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.contentItemPath(params),
      {},
      options,
      undefined,
      etag
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    etag?: string
  ): Promise<T> {
    const meta = await this.requestRaw(method, path, query, options, body, etag);
    return meta.body as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    etag?: string
  ): Promise<{ body: unknown; etag: string | null; status: number }> {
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
        if (etag !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(etag));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        const responseEtag = response.headers.get("ETag");

        if (response.ok) {
          return { body: parsed, etag: responseEtag, status: response.status };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          responseEtag
        );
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
