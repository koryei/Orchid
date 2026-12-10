/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`2020-06-01-preview`, content types and content items).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the API Management OpenAPI document. */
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

/** Properties of a content type contract. */
export interface ContentTypeContractProperties {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly schema?: Record<string, unknown>;
  readonly version?: string;
}

/** A content type resource. */
export interface ContentTypeContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ContentTypeContractProperties;
}

/** Paged collection of content types. */
export interface ContentTypeCollection {
  readonly value?: readonly ContentTypeContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Properties of a content item contract. */
export interface ContentItemContractProperties {
  readonly content?: unknown;
}

/** A content item resource. */
export interface ContentItemContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ContentItemContractProperties;
}

/** Paged collection of content items. */
export interface ContentItemCollection {
  readonly value?: readonly ContentItemContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Entity tag metadata returned by `HEAD` operations. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Azure service error payload. */
export interface ErrorResponseBody {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query parameter (default `2020-06-01-preview`). */
  apiVersion?: string;
  /** Static headers merged into every request. */
  headers?: Record<string, string>;
  /** Returns an OAuth2 bearer token used for the `Authorization` header. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
  /** Overrides the configured API version for this call. */
  apiVersion?: string;
}

/** Path and query parameters shared by every operation in this API. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Scope plus the content type identifier. */
export interface ContentTypeScope extends ServiceScope {
  contentTypeId: string;
}

/** Scope plus the content item identifier. */
export interface ContentItemScope extends ContentTypeScope {
  contentItemId: string;
}

/** Query parameters of the list operations. */
export interface ListOptions extends RequestOptions {
  /** Next page link returned by a previous call. */
  nextLink?: string;
}

/** Conditional request headers accepted by write operations. */
export interface ConditionalOptions extends RequestOptions {
  /** `If-Match` entity tag. */
  ifMatch?: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPES_PATH = `${SERVICE_PATH}/contentTypes`;
const CONTENT_TYPE_PATH = `${CONTENT_TYPES_PATH}/{contentTypeId}`;
const CONTENT_ITEMS_PATH = `${CONTENT_TYPE_PATH}/contentItems`;
const CONTENT_ITEM_PATH = `${CONTENT_ITEMS_PATH}/{contentItemId}`;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2020-06-01-preview";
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

function encodePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}"`);
    }
    return encodePathValue(key, value);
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

interface RequestInit2 {
  query?: Record<string, QueryValue>;
  json?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  apiVersion?: string;
}

/**
 * Typed client for the Azure API Management content type API.
 *
 * @example
 * const client = new OrchidClient({ getToken: () => "Bearer token" });
 * const types = await client.contentTypeListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.getToken = options.getToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${origin}${new URL(base).pathname.replace(/\/+$/, "")}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET contentTypes` — lists a collection of content type entities. */
  contentTypeListByService(
    scope: ServiceScope,
    options: ListOptions = {}
  ): Promise<ContentTypeCollection> {
    const path = options.nextLink ?? fillPath(CONTENT_TYPES_PATH, scopeParams(scope));
    return this.request<ContentTypeCollection>("GET", path, {
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET contentTypes/{contentTypeId}` — gets content type details. */
  contentTypeGet(
    scope: ContentTypeScope,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    return this.request<ContentTypeContract>(
      "GET",
      fillPath(CONTENT_TYPE_PATH, contentTypeParams(scope)),
      { signal: options.signal, apiVersion: options.apiVersion }
    );
  }

  /** `PUT contentTypes/{contentTypeId}` — creates or updates a content type. */
  contentTypeCreateOrUpdate(
    scope: ContentTypeScope,
    body: ContentTypeContract,
    options: ConditionalOptions = {}
  ): Promise<ContentTypeContract> {
    return this.request<ContentTypeContract>(
      "PUT",
      fillPath(CONTENT_TYPE_PATH, contentTypeParams(scope)),
      {
        json: body,
        headers: ifMatchHeader(options.ifMatch),
        signal: options.signal,
        apiVersion: options.apiVersion,
      }
    );
  }

  /** `DELETE contentTypes/{contentTypeId}` — removes a content type. */
  contentTypeDelete(scope: ContentTypeScope, options: ConditionalOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(CONTENT_TYPE_PATH, contentTypeParams(scope)), {
      headers: ifMatchHeader(options.ifMatch),
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET contentItems` — lists a collection of content items. */
  contentItemListByService(
    scope: ContentTypeScope,
    options: ListOptions = {}
  ): Promise<ContentItemCollection> {
    const path = options.nextLink ?? fillPath(CONTENT_ITEMS_PATH, contentTypeParams(scope));
    return this.request<ContentItemCollection>("GET", path, {
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `HEAD contentItems/{contentItemId}` — returns the content item entity tag. */
  async contentItemGetEntityTag(
    scope: ContentItemScope,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const url = this.buildUrl(fillPath(CONTENT_ITEM_PATH, contentItemParams(scope)), {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const headers = await this.buildHeaders(undefined);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method: "HEAD",
        headers,
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new ApiError(
          `HTTP ${response.status} for HEAD ${CONTENT_ITEM_PATH}`,
          response.status,
          undefined
        );
      }
      return { etag: response.headers.get("ETag") ?? response.headers.get("etag") };
    } finally {
      clearTimeout(timer);
    }
  }

  /** `GET contentItems/{contentItemId}` — returns content item details. */
  contentItemGet(
    scope: ContentItemScope,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    return this.request<ContentItemContract>(
      "GET",
      fillPath(CONTENT_ITEM_PATH, contentItemParams(scope)),
      { signal: options.signal, apiVersion: options.apiVersion }
    );
  }

  /** `PUT contentItems/{contentItemId}` — creates a new content item. */
  contentItemCreateOrUpdate(
    scope: ContentItemScope,
    body: ContentItemContract,
    options: ConditionalOptions = {}
  ): Promise<ContentItemContract> {
    return this.request<ContentItemContract>(
      "PUT",
      fillPath(CONTENT_ITEM_PATH, contentItemParams(scope)),
      {
        json: body,
        headers: ifMatchHeader(options.ifMatch),
        signal: options.signal,
        apiVersion: options.apiVersion,
      }
    );
  }

  /** `DELETE contentItems/{contentItemId}` — removes a content item. */
  contentItemDelete(scope: ContentItemScope, options: ConditionalOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath(CONTENT_ITEM_PATH, contentItemParams(scope)), {
      headers: ifMatchHeader(options.ifMatch),
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  private async buildHeaders(extra?: Record<string, string>): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.getToken) {
      const token = await this.getToken();
      if (token) {
        headers.set("Authorization", sanitizeHeaderValue(token));
      }
    }
    return headers;
  }

  private async request<T>(method: string, path: string, init: RequestInit2): Promise<T> {
    const url = this.buildUrl(path, { "api-version": init.apiVersion ?? this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.buildHeaders(init.headers);
        let body: string | undefined;
        if (init.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.json);
        }
        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          requestInit.body = body;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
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
        init.signal?.removeEventListener("abort", forwardAbort);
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

function scopeParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function contentTypeParams(scope: ContentTypeScope): Record<string, string> {
  return { ...scopeParams(scope), contentTypeId: scope.contentTypeId };
}

function contentItemParams(scope: ContentItemScope): Record<string, string> {
  return { ...contentTypeParams(scope), contentItemId: scope.contentItemId };
}

function ifMatchHeader(ifMatch: string | undefined): Record<string, string> | undefined {
  return ifMatch === undefined ? undefined : { "If-Match": ifMatch };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
