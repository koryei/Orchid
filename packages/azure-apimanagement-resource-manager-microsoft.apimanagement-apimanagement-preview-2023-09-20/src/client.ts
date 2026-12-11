/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-20`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";

const CONTENT_TYPE_PATH = `${SERVICE_PATH}/contentTypes/{contentTypeId}`;
const CONTENT_ITEM_PATH = `${CONTENT_TYPE_PATH}/contentItems/{contentItemId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PATH}/contentTypes`, operationId: "ContentType_ListByService" },
  { method: "GET", path: CONTENT_TYPE_PATH, operationId: "ContentType_Get" },
  { method: "PUT", path: CONTENT_TYPE_PATH, operationId: "ContentType_CreateOrUpdate" },
  { method: "DELETE", path: CONTENT_TYPE_PATH, operationId: "ContentType_Delete" },
  {
    method: "GET",
    path: `${CONTENT_TYPE_PATH}/contentItems`,
    operationId: "ContentItem_ListByService",
  },
  { method: "HEAD", path: CONTENT_ITEM_PATH, operationId: "ContentItem_GetEntityTag" },
  { method: "GET", path: CONTENT_ITEM_PATH, operationId: "ContentItem_Get" },
  { method: "PUT", path: CONTENT_ITEM_PATH, operationId: "ContentItem_CreateOrUpdate" },
  { method: "DELETE", path: CONTENT_ITEM_PATH, operationId: "ContentItem_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource identifier accepted by every operation. */
export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for content type operations. */
export interface ContentTypeParams extends ResourceParams {
  contentTypeId: string;
}

/** Parameters for content item operations. */
export interface ContentItemParams extends ContentTypeParams {
  contentItemId: string;
}

/** A single developer portal content type. */
export interface ContentTypeContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly id?: string;
    readonly name?: string;
    readonly description?: string;
    readonly schema?: Record<string, unknown>;
    readonly version?: string;
  };
}

/** Paged collection of content types. */
export interface ContentTypeCollection {
  readonly value?: readonly ContentTypeContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** A single developer portal content item. */
export interface ContentItemContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly id?: string;
    readonly title?: string;
    readonly description?: string;
    readonly contentTypeName?: string;
    readonly content?: string;
  };
}

/** Paged collection of content items. */
export interface ContentItemCollection {
  readonly value?: readonly ContentItemContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query parameter (default `2023-09-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  /** `If-Match` entity tag for conditional writes/deletes. */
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

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const types = await client.contentTypeListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** Build a same-origin URL for a resolved endpoint path. */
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

  /** Resolve the service-scoped path prefix from Azure resource identifiers. */
  servicePath(params: ResourceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.ApiManagement/service/${encodeSegment(params.serviceName, "serviceName")}`
    );
  }

  /** Resolve the content type path from Azure resource identifiers. */
  contentTypePath(params: ContentTypeParams): string {
    return `${this.servicePath(params)}/contentTypes/${encodeSegment(params.contentTypeId, "contentTypeId")}`;
  }

  /** Resolve the content item path from Azure resource identifiers. */
  contentItemPath(params: ContentItemParams): string {
    return `${this.contentTypePath(params)}/contentItems/${encodeSegment(params.contentItemId, "contentItemId")}`;
  }

  /** `GET .../contentTypes` — list the developer portal content types. */
  async contentTypeListByService(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<ContentTypeCollection> {
    return this.request<ContentTypeCollection>("GET", `${this.servicePath(params)}/contentTypes`, options);
  }

  /** `GET .../contentTypes/{contentTypeId}` — get one content type. */
  async contentTypeGet(
    params: ContentTypeParams,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    return this.request<ContentTypeContract>("GET", this.contentTypePath(params), options);
  }

  /** `PUT .../contentTypes/{contentTypeId}` — create or update a content type. */
  async contentTypeCreateOrUpdate(
    params: ContentTypeParams,
    body: ContentTypeContract,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    return this.request<ContentTypeContract>("PUT", this.contentTypePath(params), options, body);
  }

  /** `DELETE .../contentTypes/{contentTypeId}` — remove a content type. */
  async contentTypeDelete(params: ContentTypeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.contentTypePath(params), options);
  }

  /** `GET .../contentTypes/{contentTypeId}/contentItems` — list content items. */
  async contentItemListByService(
    params: ContentTypeParams,
    options: RequestOptions = {}
  ): Promise<ContentItemCollection> {
    return this.request<ContentItemCollection>(
      "GET",
      `${this.contentTypePath(params)}/contentItems`,
      options
    );
  }

  /** `HEAD .../contentItems/{contentItemId}` — read the content item ETag. */
  async contentItemGetEntityTag(params: ContentItemParams, options: RequestOptions = {}): Promise<string> {
    const response = await this.requestHead(this.contentItemPath(params), options);
    return response.headers.get("ETag") ?? "";
  }

  /** `GET .../contentItems/{contentItemId}` — get one content item. */
  async contentItemGet(
    params: ContentItemParams,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    return this.request<ContentItemContract>("GET", this.contentItemPath(params), options);
  }

  /** `PUT .../contentItems/{contentItemId}` — create or update a content item. */
  async contentItemCreateOrUpdate(
    params: ContentItemParams,
    body: ContentItemContract,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    return this.request<ContentItemContract>("PUT", this.contentItemPath(params), options, body);
  }

  /** `DELETE .../contentItems/{contentItemId}` — remove a content item. */
  async contentItemDelete(params: ContentItemParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.contentItemPath(params), options);
  }

  private buildHeaders(options: RequestOptions): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
    }
    if (options.ifMatch !== undefined) {
      headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async requestHead(path: string, options: RequestOptions): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method: "HEAD",
        headers: this.buildHeaders(options),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new ApiError(`HTTP ${response.status} for HEAD ${path}`, response.status, undefined);
      }
      return response;
    } finally {
      clearTimeout(timer);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(options);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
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
