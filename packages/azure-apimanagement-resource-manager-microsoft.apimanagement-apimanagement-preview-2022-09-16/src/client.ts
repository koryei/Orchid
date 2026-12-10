/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-16`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPES = `${SERVICE_ROOT}/contentTypes`;
const CONTENT_TYPE = `${CONTENT_TYPES}/{contentTypeId}`;
const CONTENT_ITEMS = `${CONTENT_TYPE}/contentItems`;
const CONTENT_ITEM = `${CONTENT_ITEMS}/{contentItemId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONTENT_TYPES, operationId: "ContentType_ListByService" },
  { method: "GET", path: CONTENT_TYPE, operationId: "ContentType_Get" },
  { method: "PUT", path: CONTENT_TYPE, operationId: "ContentType_CreateOrUpdate" },
  { method: "DELETE", path: CONTENT_TYPE, operationId: "ContentType_Delete" },
  { method: "GET", path: CONTENT_ITEMS, operationId: "ContentItem_ListByService" },
  { method: "HEAD", path: CONTENT_ITEM, operationId: "ContentItem_GetEntityTag" },
  { method: "GET", path: CONTENT_ITEM, operationId: "ContentItem_Get" },
  { method: "PUT", path: CONTENT_ITEM, operationId: "ContentItem_CreateOrUpdate" },
  { method: "DELETE", path: CONTENT_ITEM, operationId: "ContentItem_Delete" },
];

/** Default API version sent as the `api-version` query parameter. */
export const API_VERSION = "2022-09-01-preview";

/** Default ARM endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Paged ARM collection envelope. */
export interface ArmList<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Developer portal content type contract. */
export interface ContentTypeContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly name?: string;
    readonly description?: string;
    readonly schema?: Record<string, unknown>;
    readonly version?: string;
  };
}

/** Developer portal content item contract. */
export interface ContentItemContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly title?: string;
    readonly description?: string;
    readonly contentTypeId?: string;
  };
}

/** Parameters shared by every operation of the service. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

/** Parameters addressing a single content type. */
export interface ContentTypeParams extends ServiceParams {
  contentTypeId: string;
}

/** Parameters addressing a single content item. */
export interface ContentItemParams extends ContentTypeParams {
  contentItemId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Entity tag metadata returned by HEAD/GET/PUT operations. */
export interface EntityTag {
  readonly etag: string | null;
}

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

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key} (${match})`);
    }
    return encodeURIComponent(value);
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

interface HttpResult {
  readonly status: number;
  readonly etag: string | null;
  readonly body: unknown;
}

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ARM_TOKEN });
 * const types = await client.listContentTypes({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /contentTypes` — lists the developer portal content types. */
  async listContentTypes(params: ServiceParams, options: RequestOptions = {}): Promise<ArmList<ContentTypeContract>> {
    const result = await this.send("GET", CONTENT_TYPES, params, options);
    return (result.body ?? {}) as ArmList<ContentTypeContract>;
  }

  /** `GET /contentTypes/{contentTypeId}` — gets one content type. */
  async getContentType(params: ContentTypeParams, options: RequestOptions = {}): Promise<ContentTypeContract> {
    const result = await this.send("GET", CONTENT_TYPE, params, options);
    return (result.body ?? {}) as ContentTypeContract;
  }

  /** `PUT /contentTypes/{contentTypeId}` — creates or updates a content type. */
  async createOrUpdateContentType(
    params: ContentTypeParams & { ifMatch?: string },
    body: ContentTypeContract,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    const result = await this.send("PUT", CONTENT_TYPE, params, options, body, { "If-Match": params.ifMatch });
    return (result.body ?? {}) as ContentTypeContract;
  }

  /** `DELETE /contentTypes/{contentTypeId}` — removes a content type. */
  async deleteContentType(params: ContentTypeParams & { ifMatch: string }, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", CONTENT_TYPE, params, options, undefined, { "If-Match": params.ifMatch });
  }

  /** `GET /contentTypes/{contentTypeId}/contentItems` — lists content items of a content type. */
  async listContentItems(params: ContentTypeParams, options: RequestOptions = {}): Promise<ArmList<ContentItemContract>> {
    const result = await this.send("GET", CONTENT_ITEMS, params, options);
    return (result.body ?? {}) as ArmList<ContentItemContract>;
  }

  /** `HEAD /contentTypes/{contentTypeId}/contentItems/{contentItemId}` — returns the entity tag. */
  async getContentItemEntityTag(params: ContentItemParams, options: RequestOptions = {}): Promise<EntityTag> {
    const result = await this.send("HEAD", CONTENT_ITEM, params, options);
    return { etag: result.etag };
  }

  /** `GET /contentTypes/{contentTypeId}/contentItems/{contentItemId}` — gets one content item. */
  async getContentItem(params: ContentItemParams, options: RequestOptions = {}): Promise<ContentItemContract> {
    const result = await this.send("GET", CONTENT_ITEM, params, options);
    return (result.body ?? {}) as ContentItemContract;
  }

  /** `PUT /contentTypes/{contentTypeId}/contentItems/{contentItemId}` — creates or updates a content item. */
  async createOrUpdateContentItem(
    params: ContentItemParams & { ifMatch?: string },
    body: ContentItemContract,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    const result = await this.send("PUT", CONTENT_ITEM, params, options, body, { "If-Match": params.ifMatch });
    return (result.body ?? {}) as ContentItemContract;
  }

  /** `DELETE /contentTypes/{contentTypeId}/contentItems/{contentItemId}` — removes a content item. */
  async deleteContentItem(params: ContentItemParams & { ifMatch: string }, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", CONTENT_ITEM, params, options, undefined, { "If-Match": params.ifMatch });
  }

  private async send(
    method: string,
    template: string,
    params: ServiceParams & { contentTypeId?: string; contentItemId?: string },
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string | undefined> = {}
  ): Promise<HttpResult> {
    const path = fillPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      contentTypeId: params.contentTypeId ?? "",
      contentItemId: params.contentItemId ?? "",
    });
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? API_VERSION });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined && value.length > 0) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed };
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
