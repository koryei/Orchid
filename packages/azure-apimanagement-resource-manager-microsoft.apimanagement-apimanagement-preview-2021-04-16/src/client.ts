/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource-manager
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-16`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPES_PATH = `${SERVICE_PATH}/contentTypes`;
const CONTENT_TYPE_PATH = `${CONTENT_TYPES_PATH}/{contentTypeId}`;
const CONTENT_ITEMS_PATH = `${CONTENT_TYPE_PATH}/contentItems`;
const CONTENT_ITEM_PATH = `${CONTENT_ITEMS_PATH}/{contentItemId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONTENT_TYPES_PATH, operationId: "ContentType_ListByService" },
  { method: "GET", path: CONTENT_TYPE_PATH, operationId: "ContentType_Get" },
  { method: "PUT", path: CONTENT_TYPE_PATH, operationId: "ContentType_CreateOrUpdate" },
  { method: "DELETE", path: CONTENT_TYPE_PATH, operationId: "ContentType_Delete" },
  { method: "GET", path: CONTENT_ITEMS_PATH, operationId: "ContentItem_ListByService" },
  { method: "HEAD", path: CONTENT_ITEM_PATH, operationId: "ContentItem_GetEntityTag" },
  { method: "GET", path: CONTENT_ITEM_PATH, operationId: "ContentItem_Get" },
  { method: "PUT", path: CONTENT_ITEM_PATH, operationId: "ContentItem_CreateOrUpdate" },
  { method: "DELETE", path: CONTENT_ITEM_PATH, operationId: "ContentItem_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload as returned by the management plane. */
export type JsonObject = Record<string, unknown>;

/** Pageable Azure collection envelope (`value` + `nextLink`). */
export interface Collection<T = JsonObject> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Scope of an API Management service resource. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  /** Management API version, defaults to `2021-04-01-preview`. */
  readonly apiVersion?: string;
}

/** Scope of a developer-portal content type. */
export interface ContentTypeScope extends ServiceScope {
  readonly contentTypeId: string;
}

/** Scope of a developer-portal content item. */
export interface ContentItemScope extends ContentTypeScope {
  readonly contentItemId: string;
}

/** Per-call options shared by every operation. */
export interface RequestOptions {
  /** Caller abort signal, forwarded to the underlying fetch. */
  readonly signal?: AbortSignal;
  /** `If-Match` precondition sent for mutating operations. */
  readonly ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Management API version, defaults to `2021-04-01-preview`. */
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (value.includes("..") || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure API Management resource-manager API.
 *
 * @example
 * const client = new OrchidClient();
 * const types = await client.contentTypeListByService({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const trimmed = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${trimmed}${relative}`);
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

  /** `GET .../contentTypes` — lists the developer portal content types. */
  async contentTypeListByService(params: ServiceScope, options: RequestOptions = {}): Promise<Collection> {
    return this.request<Collection>(
      "GET",
      CONTENT_TYPES_PATH,
      this.servicePathParams(params),
      this.versionQuery(params.apiVersion),
      options
    );
  }

  /** `GET .../contentTypes/{contentTypeId}` — gets one content type. */
  async contentTypeGet(params: ContentTypeScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      CONTENT_TYPE_PATH,
      this.contentTypePathParams(params),
      this.versionQuery(params.apiVersion),
      options
    );
  }

  /** `PUT .../contentTypes/{contentTypeId}` — creates or updates a content type. */
  async contentTypeCreateOrUpdate(
    params: ContentTypeScope,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      CONTENT_TYPE_PATH,
      this.contentTypePathParams(params),
      this.versionQuery(params.apiVersion),
      { ...options, body }
    );
  }

  /** `DELETE .../contentTypes/{contentTypeId}` — removes a content type. */
  async contentTypeDelete(
    params: ContentTypeScope,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      CONTENT_TYPE_PATH,
      this.contentTypePathParams(params),
      this.versionQuery(params.apiVersion),
      { ...options, ifMatch }
    );
  }

  /** `GET .../contentTypes/{contentTypeId}/contentItems` — lists content items. */
  async contentItemListByService(params: ContentTypeScope, options: RequestOptions = {}): Promise<Collection> {
    return this.request<Collection>(
      "GET",
      CONTENT_ITEMS_PATH,
      this.contentTypePathParams(params),
      this.versionQuery(params.apiVersion),
      options
    );
  }

  /** `HEAD .../contentItems/{contentItemId}` — reads the entity ETag. */
  async contentItemGetEntityTag(params: ContentItemScope, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "HEAD",
      CONTENT_ITEM_PATH,
      this.contentItemPathParams(params),
      this.versionQuery(params.apiVersion),
      options
    );
  }

  /** `GET .../contentItems/{contentItemId}` — gets one content item. */
  async contentItemGet(params: ContentItemScope, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      CONTENT_ITEM_PATH,
      this.contentItemPathParams(params),
      this.versionQuery(params.apiVersion),
      options
    );
  }

  /** `PUT .../contentItems/{contentItemId}` — creates or updates a content item. */
  async contentItemCreateOrUpdate(
    params: ContentItemScope,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      CONTENT_ITEM_PATH,
      this.contentItemPathParams(params),
      this.versionQuery(params.apiVersion),
      { ...options, body }
    );
  }

  /** `DELETE .../contentItems/{contentItemId}` — removes a content item. */
  async contentItemDelete(
    params: ContentItemScope,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      CONTENT_ITEM_PATH,
      this.contentItemPathParams(params),
      this.versionQuery(params.apiVersion),
      { ...options, ifMatch }
    );
  }

  private servicePathParams(params: ServiceScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private contentTypePathParams(params: ContentTypeScope): Record<string, string> {
    return { ...this.servicePathParams(params), contentTypeId: params.contentTypeId };
  }

  private contentItemPathParams(params: ContentItemScope): Record<string, string> {
    return { ...this.contentTypePathParams(params), contentItemId: params.contentItemId };
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    init: RequestOptions & { readonly body?: unknown }
  ): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (init.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(init.ifMatch));
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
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
