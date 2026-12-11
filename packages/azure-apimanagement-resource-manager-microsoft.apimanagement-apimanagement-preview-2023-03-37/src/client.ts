/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-37`).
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
const TAGS = `${SERVICE}/tags`;
const TAG = `${TAGS}/{tagId}`;
const API_LINKS = `${TAG}/apiLinks`;
const API_LINK = `${API_LINKS}/{apiLinkId}`;
const OPERATION_LINKS = `${TAG}/operationLinks`;
const OPERATION_LINK = `${OPERATION_LINKS}/{operationLinkId}`;
const PRODUCT_LINKS = `${TAG}/productLinks`;
const PRODUCT_LINK = `${PRODUCT_LINKS}/{productLinkId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAGS, operationId: "Tag_ListByService" },
  { method: "HEAD", path: TAG, operationId: "Tag_GetEntityState" },
  { method: "GET", path: TAG, operationId: "Tag_Get" },
  { method: "PUT", path: TAG, operationId: "Tag_CreateOrUpdate" },
  { method: "PATCH", path: TAG, operationId: "Tag_Update" },
  { method: "DELETE", path: TAG, operationId: "Tag_Delete" },
  { method: "GET", path: API_LINKS, operationId: "TagApiLink_ListByProduct" },
  { method: "GET", path: API_LINK, operationId: "TagApiLink_Get" },
  { method: "PUT", path: API_LINK, operationId: "TagApiLink_CreateOrUpdate" },
  { method: "DELETE", path: API_LINK, operationId: "TagApiLink_Delete" },
  { method: "GET", path: OPERATION_LINKS, operationId: "TagOperationLink_ListByProduct" },
  { method: "GET", path: OPERATION_LINK, operationId: "TagOperationLink_Get" },
  { method: "PUT", path: OPERATION_LINK, operationId: "TagOperationLink_CreateOrUpdate" },
  { method: "DELETE", path: OPERATION_LINK, operationId: "TagOperationLink_Delete" },
  { method: "GET", path: PRODUCT_LINKS, operationId: "TagProductLink_ListByProduct" },
  { method: "GET", path: PRODUCT_LINK, operationId: "TagProductLink_Get" },
  { method: "PUT", path: PRODUCT_LINK, operationId: "TagProductLink_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_LINK, operationId: "TagProductLink_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource coordinates shared by every operation. */
export interface Scope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint root (default `https://management.azure.com`). */
  baseUrl?: string;
  /** Azure API version (default `2023-03-01-preview`). */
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
  signal?: AbortSignal;
}

/** Result of a single SDK call including transport metadata. */
export interface SdkResult<T> {
  readonly status: number;
  readonly etag: string | undefined;
  readonly data: T;
}

/** Properties of a tag. */
export interface TagProperties {
  readonly displayName?: string;
  readonly tag?: string;
}

/** A tag entity. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagProperties;
}

/** Paged collection of tag entities. */
export interface TagCollection {
  readonly value?: readonly TagContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Properties of a tag to API link. */
export interface TagApiLinkProperties {
  readonly apiId?: string;
}

/** A tag to API link entity. */
export interface TagApiLinkContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagApiLinkProperties;
}

/** Paged collection of tag to API links. */
export interface TagApiLinkCollection {
  readonly value?: readonly TagApiLinkContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Properties of a tag to operation link. */
export interface TagOperationLinkProperties {
  readonly operationId?: string;
}

/** A tag to operation link entity. */
export interface TagOperationLinkContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagOperationLinkProperties;
}

/** Paged collection of tag to operation links. */
export interface TagOperationLinkCollection {
  readonly value?: readonly TagOperationLinkContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Properties of a tag to product link. */
export interface TagProductLinkProperties {
  readonly productId?: string;
}

/** A tag to product link entity. */
export interface TagProductLinkContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagProductLinkProperties;
}

/** Paged collection of tag to product links. */
export interface TagProductLinkCollection {
  readonly value?: readonly TagProductLinkContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Create/update payload for a tag. */
export interface TagParameters {
  readonly properties?: TagProperties;
}

/** Create/update payload for a tag to API link. */
export interface TagApiLinkParameters {
  readonly properties?: TagApiLinkProperties;
}

/** Create/update payload for a tag to operation link. */
export interface TagOperationLinkParameters {
  readonly properties?: TagOperationLinkProperties;
}

/** Create/update payload for a tag to product link. */
export interface TagProductLinkParameters {
  readonly properties?: TagProductLinkProperties;
}

/** OData query options accepted by collection operations. */
export interface ListOptions extends RequestOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly scope?: string;
}

/** Options for tag collection operations. */
export interface TagListOptions extends ListOptions {
  readonly ifMatch?: string;
}

/** Options requiring a concurrency token. */
export interface IfMatchOptions extends RequestOptions {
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

function pathVars(scope: Scope, extra?: Record<string, string>): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
    ...extra,
  };
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (match, rawKey: string) => {
    const value = vars[rawKey];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${rawKey} in ${match}`);
    }
    return encodeURIComponent(value);
  });
}

interface CallInit {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly ifMatch?: string;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Azure API Management Tag API.
 *
 * @example
 * const client = new OrchidClient();
 * const tags = await client.tagListByService(scope);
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
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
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

  /** `GET /tags` — lists a collection of tags defined within a service instance. */
  async tagListByService(scope: Scope, options: TagListOptions = {}): Promise<TagCollection> {
    const result = await this.execute<TagCollection>("GET", fill(TAGS, pathVars(scope)), {
      query: { "$filter": options.filter, "$top": options.top, "$skip": options.skip, scope: options.scope },
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
    return result.data;
  }

  /** `HEAD /tags/{tagId}` — returns the entity state version (ETag) of a tag. */
  async tagGetEntityState(scope: Scope, tagId: string, options: RequestOptions = {}): Promise<string | undefined> {
    const result = await this.execute<void>("HEAD", fill(TAG, pathVars(scope, { tagId })), {
      signal: options.signal,
    });
    return result.etag;
  }

  /** `GET /tags/{tagId}` — gets the details of a tag. */
  async tagGet(scope: Scope, tagId: string, options: RequestOptions = {}): Promise<TagContract> {
    const result = await this.execute<TagContract>("GET", fill(TAG, pathVars(scope, { tagId })), {
      signal: options.signal,
    });
    return result.data;
  }

  /** `PUT /tags/{tagId}` — creates or updates a tag. */
  async tagCreateOrUpdate(
    scope: Scope,
    tagId: string,
    body: TagParameters,
    options: TagListOptions = {}
  ): Promise<TagContract> {
    const result = await this.execute<TagContract>("PUT", fill(TAG, pathVars(scope, { tagId })), {
      body,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
    return result.data;
  }

  /** `PATCH /tags/{tagId}` — updates the details of a tag. */
  async tagUpdate(
    scope: Scope,
    tagId: string,
    body: TagParameters,
    options: IfMatchOptions
  ): Promise<TagContract> {
    const result = await this.execute<TagContract>("PATCH", fill(TAG, pathVars(scope, { tagId })), {
      body,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
    return result.data;
  }

  /** `DELETE /tags/{tagId}` — deletes a specific tag. */
  async tagDelete(scope: Scope, tagId: string, options: IfMatchOptions): Promise<void> {
    await this.execute<void>("DELETE", fill(TAG, pathVars(scope, { tagId })), {
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `GET /tags/{tagId}/apiLinks` — lists the API links associated with a tag. */
  tagApiLinkListByProduct(
    scope: Scope,
    tagId: string,
    options: ListOptions = {}
  ): Promise<TagApiLinkCollection> {
    return this.listLinks<TagApiLinkCollection>(API_LINKS, scope, tagId, options);
  }

  /** `GET /tags/{tagId}/apiLinks/{apiLinkId}` — gets the API link for the tag. */
  tagApiLinkGet(
    scope: Scope,
    tagId: string,
    apiLinkId: string,
    options: RequestOptions = {}
  ): Promise<TagApiLinkContract> {
    return this.getLink<TagApiLinkContract>(API_LINK, scope, tagId, apiLinkId, options);
  }

  /** `PUT /tags/{tagId}/apiLinks/{apiLinkId}` — adds an API to the tag via link. */
  tagApiLinkCreateOrUpdate(
    scope: Scope,
    tagId: string,
    apiLinkId: string,
    body: TagApiLinkParameters,
    options: RequestOptions = {}
  ): Promise<TagApiLinkContract> {
    return this.putLink<TagApiLinkContract>(API_LINK, scope, tagId, apiLinkId, body, options);
  }

  /** `DELETE /tags/{tagId}/apiLinks/{apiLinkId}` — deletes an API from the tag. */
  async tagApiLinkDelete(
    scope: Scope,
    tagId: string,
    apiLinkId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.deleteLink(API_LINK, scope, tagId, apiLinkId, options);
  }

  /** `GET /tags/{tagId}/operationLinks` — lists the operation links of a tag. */
  tagOperationLinkListByProduct(
    scope: Scope,
    tagId: string,
    options: ListOptions = {}
  ): Promise<TagOperationLinkCollection> {
    return this.listLinks<TagOperationLinkCollection>(OPERATION_LINKS, scope, tagId, options);
  }

  /** `GET /tags/{tagId}/operationLinks/{operationLinkId}` — gets an operation link. */
  tagOperationLinkGet(
    scope: Scope,
    tagId: string,
    operationLinkId: string,
    options: RequestOptions = {}
  ): Promise<TagOperationLinkContract> {
    return this.getLink<TagOperationLinkContract>(OPERATION_LINK, scope, tagId, operationLinkId, options);
  }

  /** `PUT /tags/{tagId}/operationLinks/{operationLinkId}` — adds an operation to the tag. */
  tagOperationLinkCreateOrUpdate(
    scope: Scope,
    tagId: string,
    operationLinkId: string,
    body: TagOperationLinkParameters,
    options: RequestOptions = {}
  ): Promise<TagOperationLinkContract> {
    return this.putLink<TagOperationLinkContract>(
      OPERATION_LINK,
      scope,
      tagId,
      operationLinkId,
      body,
      options
    );
  }

  /** `DELETE /tags/{tagId}/operationLinks/{operationLinkId}` — removes an operation from the tag. */
  async tagOperationLinkDelete(
    scope: Scope,
    tagId: string,
    operationLinkId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.deleteLink(OPERATION_LINK, scope, tagId, operationLinkId, options);
  }

  /** `GET /tags/{tagId}/productLinks` — lists the product links of a tag. */
  tagProductLinkListByProduct(
    scope: Scope,
    tagId: string,
    options: ListOptions = {}
  ): Promise<TagProductLinkCollection> {
    return this.listLinks<TagProductLinkCollection>(PRODUCT_LINKS, scope, tagId, options);
  }

  /** `GET /tags/{tagId}/productLinks/{productLinkId}` — gets a product link. */
  tagProductLinkGet(
    scope: Scope,
    tagId: string,
    productLinkId: string,
    options: RequestOptions = {}
  ): Promise<TagProductLinkContract> {
    return this.getLink<TagProductLinkContract>(PRODUCT_LINK, scope, tagId, productLinkId, options);
  }

  /** `PUT /tags/{tagId}/productLinks/{productLinkId}` — adds a product to the tag. */
  tagProductLinkCreateOrUpdate(
    scope: Scope,
    tagId: string,
    productLinkId: string,
    body: TagProductLinkParameters,
    options: RequestOptions = {}
  ): Promise<TagProductLinkContract> {
    return this.putLink<TagProductLinkContract>(PRODUCT_LINK, scope, tagId, productLinkId, body, options);
  }

  /** `DELETE /tags/{tagId}/productLinks/{productLinkId}` — removes a product from the tag. */
  async tagProductLinkDelete(
    scope: Scope,
    tagId: string,
    productLinkId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.deleteLink(PRODUCT_LINK, scope, tagId, productLinkId, options);
  }

  private async listLinks<T>(
    template: string,
    scope: Scope,
    tagId: string,
    options: ListOptions
  ): Promise<T> {
    const result = await this.execute<T>("GET", fill(template, pathVars(scope, { tagId })), {
      query: { "$filter": options.filter, "$top": options.top, "$skip": options.skip },
      signal: options.signal,
    });
    return result.data;
  }

  private async getLink<T>(
    template: string,
    scope: Scope,
    tagId: string,
    linkId: string,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.execute<T>(
      "GET",
      fill(template, pathVars(scope, { tagId, [linkParam(template)]: linkId })),
      { signal: options.signal }
    );
    return result.data;
  }

  private async putLink<T>(
    template: string,
    scope: Scope,
    tagId: string,
    linkId: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.execute<T>(
      "PUT",
      fill(template, pathVars(scope, { tagId, [linkParam(template)]: linkId })),
      { body, signal: options.signal }
    );
    return result.data;
  }

  private async deleteLink(
    template: string,
    scope: Scope,
    tagId: string,
    linkId: string,
    options: RequestOptions
  ): Promise<void> {
    await this.execute<void>("DELETE", fill(template, pathVars(scope, { tagId, [linkParam(template)]: linkId })), {
      signal: options.signal,
    });
  }

  private async execute<T>(method: string, path: string, init: CallInit = {}): Promise<SdkResult<T>> {
    const url = this.buildUrl(path, init.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (init.ifMatch !== undefined) {
      headers.set("If-Match", sanitizeHeaderValue(init.ifMatch));
    }
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return {
            status: response.status,
            etag: response.headers.get("ETag") ?? undefined,
            data: parsed as T,
          };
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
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

function linkParam(template: string): string {
  if (template === API_LINK) {
    return "apiLinkId";
  }
  if (template === OPERATION_LINK) {
    return "operationLinkId";
  }
  return "productLinkId";
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
