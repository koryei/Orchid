/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-36`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;
const API_LINKS_PATH = `${TAG_PATH}/apiLinks`;
const API_LINK_PATH = `${API_LINKS_PATH}/{apiLinkId}`;
const OPERATION_LINKS_PATH = `${TAG_PATH}/operationLinks`;
const OPERATION_LINK_PATH = `${OPERATION_LINKS_PATH}/{operationLinkId}`;
const PRODUCT_LINKS_PATH = `${TAG_PATH}/productLinks`;
const PRODUCT_LINK_PATH = `${PRODUCT_LINKS_PATH}/{productLinkId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAGS_PATH, operationId: "Tag_ListByService" },
  { method: "HEAD", path: TAG_PATH, operationId: "Tag_GetEntityState" },
  { method: "GET", path: TAG_PATH, operationId: "Tag_Get" },
  { method: "PUT", path: TAG_PATH, operationId: "Tag_CreateOrUpdate" },
  { method: "PATCH", path: TAG_PATH, operationId: "Tag_Update" },
  { method: "DELETE", path: TAG_PATH, operationId: "Tag_Delete" },
  { method: "GET", path: API_LINKS_PATH, operationId: "TagApiLink_ListByProduct" },
  { method: "GET", path: API_LINK_PATH, operationId: "TagApiLink_Get" },
  { method: "PUT", path: API_LINK_PATH, operationId: "TagApiLink_CreateOrUpdate" },
  { method: "DELETE", path: API_LINK_PATH, operationId: "TagApiLink_Delete" },
  { method: "GET", path: OPERATION_LINKS_PATH, operationId: "TagOperationLink_ListByProduct" },
  { method: "GET", path: OPERATION_LINK_PATH, operationId: "TagOperationLink_Get" },
  { method: "PUT", path: OPERATION_LINK_PATH, operationId: "TagOperationLink_CreateOrUpdate" },
  { method: "DELETE", path: OPERATION_LINK_PATH, operationId: "TagOperationLink_Delete" },
  { method: "GET", path: PRODUCT_LINKS_PATH, operationId: "TagProductLink_ListByProduct" },
  { method: "GET", path: PRODUCT_LINK_PATH, operationId: "TagProductLink_Get" },
  { method: "PUT", path: PRODUCT_LINK_PATH, operationId: "TagProductLink_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_LINK_PATH, operationId: "TagProductLink_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter (default `2022-09-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  bearerToken?: string;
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

/** ARM resource scope addressing one API Management service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** OData paging parameters shared by every list operation. */
export interface PagingParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Scope addressing one tag. */
export type TagRef = ServiceScope & { tagId: string };

/** Scope addressing one tag/API link. */
export type ApiLinkRef = TagRef & { apiLinkId: string };

/** Scope addressing one tag/operation link. */
export type OperationLinkRef = TagRef & { operationLinkId: string };

/** Scope addressing one tag/product link. */
export type ProductLinkRef = TagRef & { productLinkId: string };

/** Tag entity state version returned by `HEAD` requests. */
export interface EntityState {
  readonly etag: string | null;
}

/** Tag contract returned by the service. */
export interface TagContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: { displayName?: string };
}

/** Paginated list of tags. */
export interface TagCollection {
  value?: TagContract[];
  nextLink?: string;
  count?: number;
}

/** Payload accepted by tag create/update operations. */
export interface TagCreateUpdateParameters {
  properties?: { displayName?: string };
}

/** Tag/API link contract. */
export interface TagApiLinkContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: { apiId?: string };
}

/** Paginated list of tag/API links. */
export interface TagApiLinkCollection {
  value?: TagApiLinkContract[];
  nextLink?: string;
  count?: number;
}

/** Tag/operation link contract. */
export interface TagOperationLinkContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: { operationId?: string };
}

/** Paginated list of tag/operation links. */
export interface TagOperationLinkCollection {
  value?: TagOperationLinkContract[];
  nextLink?: string;
  count?: number;
}

/** Tag/product link contract. */
export interface TagProductLinkContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: { productId?: string };
}

/** Paginated list of tag/product links. */
export interface TagProductLinkCollection {
  value?: TagProductLinkContract[];
  nextLink?: string;
  count?: number;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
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

function fillPath(template: string, values: Record<string, string>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
  if (filled.includes("{") || filled.includes("}")) {
    throw new Error("Unresolved path parameter");
  }
  return filled;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

const scopeValues = (params: ServiceScope): Record<string, string> => ({
  subscriptionId: params.subscriptionId,
  resourceGroupName: params.resourceGroupName,
  serviceName: params.serviceName,
});

const tagValues = (params: TagRef): Record<string, string> => ({
  ...scopeValues(params),
  tagId: params.tagId,
});

/**
 * Typed client for the Azure API Management Tag API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const tags = await client.listTags({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** `GET /tags` — lists a collection of tags defined within a service instance. */
  async listTags(
    params: ServiceScope & PagingParams & { scope?: string },
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.send<TagCollection>(
      "GET",
      TAGS_PATH,
      scopeValues(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip, scope: params.scope },
      undefined,
      options
    );
  }

  /** `HEAD /tags/{tagId}` — entity state version of a tag. */
  async getTagEntityState(params: TagRef, options: RequestOptions = {}): Promise<EntityState> {
    return this.send<EntityState>("HEAD", TAG_PATH, tagValues(params), {}, undefined, options);
  }

  /** `GET /tags/{tagId}` — details of one tag. */
  async getTag(params: TagRef, options: RequestOptions = {}): Promise<TagContract> {
    return this.send<TagContract>("GET", TAG_PATH, tagValues(params), {}, undefined, options);
  }

  /** `PUT /tags/{tagId}` — creates or updates a tag. */
  async createOrUpdateTag(
    params: TagRef & { body: TagCreateUpdateParameters; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.send<TagContract>(
      "PUT",
      TAG_PATH,
      tagValues(params),
      {},
      params.body,
      { ...options, ifMatch: params.ifMatch }
    );
  }

  /** `PATCH /tags/{tagId}` — updates a tag. */
  async updateTag(
    params: TagRef & { body: TagCreateUpdateParameters; ifMatch: string },
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.send<TagContract>("PATCH", TAG_PATH, tagValues(params), {}, params.body, {
      ...options,
      ifMatch: params.ifMatch,
    });
  }

  /** `DELETE /tags/{tagId}` — deletes a tag. */
  async deleteTag(params: TagRef & { ifMatch: string }, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", TAG_PATH, tagValues(params), {}, undefined, {
      ...options,
      ifMatch: params.ifMatch,
    });
  }

  /** `GET /tags/{tagId}/apiLinks` — lists API links associated with a tag. */
  async listTagApiLinks(params: TagRef & PagingParams, options: RequestOptions = {}): Promise<TagApiLinkCollection> {
    return this.send<TagApiLinkCollection>(
      "GET",
      API_LINKS_PATH,
      tagValues(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `GET /tags/{tagId}/apiLinks/{apiLinkId}` — gets one API link. */
  async getTagApiLink(params: ApiLinkRef, options: RequestOptions = {}): Promise<TagApiLinkContract> {
    return this.send<TagApiLinkContract>(
      "GET",
      API_LINK_PATH,
      { ...tagValues(params), apiLinkId: params.apiLinkId },
      {},
      undefined,
      options
    );
  }

  /** `PUT /tags/{tagId}/apiLinks/{apiLinkId}` — adds an API to a tag. */
  async createOrUpdateTagApiLink(
    params: ApiLinkRef & { body: TagApiLinkContract },
    options: RequestOptions = {}
  ): Promise<TagApiLinkContract> {
    return this.send<TagApiLinkContract>(
      "PUT",
      API_LINK_PATH,
      { ...tagValues(params), apiLinkId: params.apiLinkId },
      {},
      params.body,
      options
    );
  }

  /** `DELETE /tags/{tagId}/apiLinks/{apiLinkId}` — removes an API from a tag. */
  async deleteTagApiLink(params: ApiLinkRef, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      API_LINK_PATH,
      { ...tagValues(params), apiLinkId: params.apiLinkId },
      {},
      undefined,
      options
    );
  }

  /** `GET /tags/{tagId}/operationLinks` — lists operation links associated with a tag. */
  async listTagOperationLinks(
    params: TagRef & PagingParams,
    options: RequestOptions = {}
  ): Promise<TagOperationLinkCollection> {
    return this.send<TagOperationLinkCollection>(
      "GET",
      OPERATION_LINKS_PATH,
      tagValues(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `GET /tags/{tagId}/operationLinks/{operationLinkId}` — gets one operation link. */
  async getTagOperationLink(
    params: OperationLinkRef,
    options: RequestOptions = {}
  ): Promise<TagOperationLinkContract> {
    return this.send<TagOperationLinkContract>(
      "GET",
      OPERATION_LINK_PATH,
      { ...tagValues(params), operationLinkId: params.operationLinkId },
      {},
      undefined,
      options
    );
  }

  /** `PUT /tags/{tagId}/operationLinks/{operationLinkId}` — adds an operation to a tag. */
  async createOrUpdateTagOperationLink(
    params: OperationLinkRef & { body: TagOperationLinkContract },
    options: RequestOptions = {}
  ): Promise<TagOperationLinkContract> {
    return this.send<TagOperationLinkContract>(
      "PUT",
      OPERATION_LINK_PATH,
      { ...tagValues(params), operationLinkId: params.operationLinkId },
      {},
      params.body,
      options
    );
  }

  /** `DELETE /tags/{tagId}/operationLinks/{operationLinkId}` — removes an operation from a tag. */
  async deleteTagOperationLink(params: OperationLinkRef, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      OPERATION_LINK_PATH,
      { ...tagValues(params), operationLinkId: params.operationLinkId },
      {},
      undefined,
      options
    );
  }

  /** `GET /tags/{tagId}/productLinks` — lists product links associated with a tag. */
  async listTagProductLinks(
    params: TagRef & PagingParams,
    options: RequestOptions = {}
  ): Promise<TagProductLinkCollection> {
    return this.send<TagProductLinkCollection>(
      "GET",
      PRODUCT_LINKS_PATH,
      tagValues(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `GET /tags/{tagId}/productLinks/{productLinkId}` — gets one product link. */
  async getTagProductLink(
    params: ProductLinkRef,
    options: RequestOptions = {}
  ): Promise<TagProductLinkContract> {
    return this.send<TagProductLinkContract>(
      "GET",
      PRODUCT_LINK_PATH,
      { ...tagValues(params), productLinkId: params.productLinkId },
      {},
      undefined,
      options
    );
  }

  /** `PUT /tags/{tagId}/productLinks/{productLinkId}` — adds a product to a tag. */
  async createOrUpdateTagProductLink(
    params: ProductLinkRef & { body: TagProductLinkContract },
    options: RequestOptions = {}
  ): Promise<TagProductLinkContract> {
    return this.send<TagProductLinkContract>(
      "PUT",
      PRODUCT_LINK_PATH,
      { ...tagValues(params), productLinkId: params.productLinkId },
      {},
      params.body,
      options
    );
  }

  /** `DELETE /tags/{tagId}/productLinks/{productLinkId}` — removes a product from a tag. */
  async deleteTagProductLink(params: ProductLinkRef, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>(
      "DELETE",
      PRODUCT_LINK_PATH,
      { ...tagValues(params), productLinkId: params.productLinkId },
      {},
      undefined,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    values: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions & { ifMatch?: string }
  ): Promise<T> {
    const path = fillPath(template, values);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const etag = response.headers.get("ETag");

        if (response.ok) {
          if (method === "HEAD") {
            return { etag } as T;
          }
          if (text.length === 0) {
            return undefined as T;
          }
          return parseJson(text) as T;
        }

        const parsed = text.length === 0 ? undefined : this.tryParse(text);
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

  private tryParse(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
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
