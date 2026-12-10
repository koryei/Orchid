/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`2022-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPES = `${SERVICE}/contentTypes`;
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter bag; unknown names resolve to `undefined`. */
export interface PathParams {
  readonly [param: string]: string | undefined;
}

/** Path parameters identifying an API Management service. */
export interface ServiceParams extends PathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters identifying a developer portal content type. */
export interface ContentTypeParams extends ServiceParams {
  readonly contentTypeId: string;
}

/** Path parameters identifying a developer portal content item. */
export interface ContentItemParams extends ContentTypeParams {
  readonly contentItemId: string;
}

/** Properties of a developer portal content type. */
export interface ContentTypeProperties {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly schema?: Record<string, unknown>;
  readonly version?: string;
}

/** Developer portal content type contract. */
export interface ContentTypeContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ContentTypeProperties;
}

/** Paged collection of content types. */
export interface ContentTypeCollection {
  readonly value?: readonly ContentTypeContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Properties of a developer portal content item. */
export interface ContentItemProperties {
  readonly id?: string;
  readonly contentTypeId?: string;
  readonly title?: string;
  readonly description?: string;
  readonly content?: string;
  readonly resource?: Record<string, unknown>;
}

/** Developer portal content item contract. */
export interface ContentItemContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ContentItemProperties;
}

/** Paged collection of content items. */
export interface ContentItemCollection {
  readonly value?: readonly ContentItemContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Entity tag state returned by `HEAD` requests. */
export interface EntityTagState {
  readonly status: number;
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server (`https://management.azure.com`). */
  baseUrl?: string;
  /** `api-version` query value (defaults to `2022-04-01-preview`). */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Value for the optional `If-Match` header (conditional updates). */
  readonly ifMatch?: string;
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

interface RawResponse {
  readonly status: number;
  readonly etag: string | null;
  readonly body: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

function expandPath(template: string, params: PathParams): string {
  return template.replace(PATH_PARAM, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient();
 * const types = await client.listContentTypes({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET` on the content type collection. */
  async listContentTypes(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ContentTypeCollection> {
    return this.json<ContentTypeCollection>("GET", CONTENT_TYPES, params, undefined, options);
  }

  /** `GET` a single content type. */
  async getContentType(
    params: ContentTypeParams,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    return this.json<ContentTypeContract>("GET", CONTENT_TYPE, params, undefined, options);
  }

  /** `PUT` (create or update) a content type. */
  async createOrUpdateContentType(
    params: ContentTypeParams,
    body: ContentTypeContract,
    options: RequestOptions = {}
  ): Promise<ContentTypeContract> {
    return this.json<ContentTypeContract>("PUT", CONTENT_TYPE, params, body, options);
  }

  /** `DELETE` a content type. */
  async deleteContentType(params: ContentTypeParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", CONTENT_TYPE, params, undefined, options);
  }

  /** `GET` the content items of a content type. */
  async listContentItems(
    params: ContentTypeParams,
    options: RequestOptions = {}
  ): Promise<ContentItemCollection> {
    return this.json<ContentItemCollection>("GET", CONTENT_ITEMS, params, undefined, options);
  }

  /** `HEAD` the entity tag of a content item. */
  async getContentItemEntityTag(
    params: ContentItemParams,
    options: RequestOptions = {}
  ): Promise<EntityTagState> {
    const response = await this.send("HEAD", CONTENT_ITEM, params, undefined, options);
    return { status: response.status, etag: response.etag };
  }

  /** `GET` a single content item. */
  async getContentItem(
    params: ContentItemParams,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    return this.json<ContentItemContract>("GET", CONTENT_ITEM, params, undefined, options);
  }

  /** `PUT` (create or update) a content item. */
  async createOrUpdateContentItem(
    params: ContentItemParams,
    body: ContentItemContract,
    options: RequestOptions = {}
  ): Promise<ContentItemContract> {
    return this.json<ContentItemContract>("PUT", CONTENT_ITEM, params, body, options);
  }

  /** `DELETE` a content item. */
  async deleteContentItem(params: ContentItemParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", CONTENT_ITEM, params, undefined, options);
  }

  private async json<T>(
    method: string,
    template: string,
    params: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, template, params, body, options);
    return response.body as T;
  }

  private async send(
    method: string,
    template: string,
    params: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(expandPath(template, params), { "api-version": this.apiVersion });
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
