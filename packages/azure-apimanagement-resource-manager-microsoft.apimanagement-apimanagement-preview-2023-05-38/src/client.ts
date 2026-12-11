/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-38`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TAGS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAGS, operationId: "Tag_ListByService" },
  { method: "HEAD", path: `${TAGS}/{tagId}`, operationId: "Tag_GetEntityState" },
  { method: "GET", path: `${TAGS}/{tagId}`, operationId: "Tag_Get" },
  { method: "PUT", path: `${TAGS}/{tagId}`, operationId: "Tag_CreateOrUpdate" },
  { method: "PATCH", path: `${TAGS}/{tagId}`, operationId: "Tag_Update" },
  { method: "DELETE", path: `${TAGS}/{tagId}`, operationId: "Tag_Delete" },
  { method: "GET", path: `${TAGS}/{tagId}/apiLinks`, operationId: "TagApiLink_ListByProduct" },
  { method: "GET", path: `${TAGS}/{tagId}/apiLinks/{apiLinkId}`, operationId: "TagApiLink_Get" },
  { method: "PUT", path: `${TAGS}/{tagId}/apiLinks/{apiLinkId}`, operationId: "TagApiLink_CreateOrUpdate" },
  { method: "DELETE", path: `${TAGS}/{tagId}/apiLinks/{apiLinkId}`, operationId: "TagApiLink_Delete" },
  { method: "GET", path: `${TAGS}/{tagId}/operationLinks`, operationId: "TagOperationLink_ListByProduct" },
  { method: "GET", path: `${TAGS}/{tagId}/operationLinks/{operationLinkId}`, operationId: "TagOperationLink_Get" },
  { method: "PUT", path: `${TAGS}/{tagId}/operationLinks/{operationLinkId}`, operationId: "TagOperationLink_CreateOrUpdate" },
  { method: "DELETE", path: `${TAGS}/{tagId}/operationLinks/{operationLinkId}`, operationId: "TagOperationLink_Delete" },
  { method: "GET", path: `${TAGS}/{tagId}/productLinks`, operationId: "TagProductLink_ListByProduct" },
  { method: "GET", path: `${TAGS}/{tagId}/productLinks/{productLinkId}`, operationId: "TagProductLink_Get" },
  { method: "PUT", path: `${TAGS}/{tagId}/productLinks/{productLinkId}`, operationId: "TagProductLink_CreateOrUpdate" },
  { method: "DELETE", path: `${TAGS}/{tagId}/productLinks/{productLinkId}`, operationId: "TagProductLink_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single Azure API Management entity payload. */
export interface EntityContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

export type TagContract = EntityContract;
export type TagApiLinkContract = EntityContract;
export type TagOperationLinkContract = EntityContract;
export type TagProductLinkContract = EntityContract;

/** Paged collection envelope returned by list operations. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
  readonly count?: number;
}

export type TagCollection = Page<TagContract>;
export type TagApiLinkCollection = Page<TagApiLinkContract>;
export type TagOperationLinkCollection = Page<TagOperationLinkContract>;
export type TagProductLinkCollection = Page<TagProductLinkContract>;

/** OData-style list parameters shared by every collection operation. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly scope?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options for operations requiring an `If-Match` precondition. */
export interface ConditionalOptions extends RequestOptions {
  readonly ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  readonly baseUrl?: string;
  /** Azure subscription id used in the resource path. */
  readonly subscriptionId?: string;
  /** Resource group containing the service. */
  readonly resourceGroupName?: string;
  /** API Management service name. */
  readonly serviceName?: string;
  /** `api-version` query value (default `2023-05-01-preview`). */
  readonly apiVersion?: string;
  /** Value for the `Ocp-Apim-Subscription-Key` header. */
  readonly subscriptionKey?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
  readonly bearerToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

/** Raw response shape used internally by the typed methods. */
interface RawResponse {
  readonly status: number;
  readonly etag: string | null;
  readonly data: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";
const DEFAULT_SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const DEFAULT_RESOURCE_GROUP = "default";
const DEFAULT_SERVICE = "default";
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

function listQuery(params: ListParams): Record<string, QueryValue> {
  return {
    $filter: params.filter,
    $top: params.top,
    $skip: params.skip,
    scope: params.scope,
  };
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

/** Typed client for the Azure API Management Tag API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion: string;
  private readonly subscriptionKey: string | undefined;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? DEFAULT_SUBSCRIPTION;
    this.resourceGroupName = options.resourceGroupName ?? DEFAULT_RESOURCE_GROUP;
    this.serviceName = options.serviceName ?? DEFAULT_SERVICE;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionKey = options.subscriptionKey;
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

  /** Resource path of the tags collection, optionally extended by segments. */
  tagsPath(...segments: string[]): string {
    const base = `/subscriptions/${encodeURIComponent(this.subscriptionId)}/resourceGroups/${encodeURIComponent(
      this.resourceGroupName
    )}/providers/Microsoft.ApiManagement/service/${encodeURIComponent(this.serviceName)}/tags`;
    const clean = segments.filter((segment) => segment.length > 0);
    if (clean.length === 0) {
      return base;
    }
    return `${base}/${clean.map((segment) => encodeURIComponent(segment)).join("/")}`;
  }

  /** `GET /tags` — lists a collection of tags defined within a service instance. */
  async listTags(params: ListParams = {}, options: RequestOptions = {}): Promise<TagCollection> {
    return this.json<TagCollection>("GET", this.tagsPath(), { query: listQuery(params), signal: options.signal });
  }

  /** `HEAD /tags/{tagId}` — entity state version (ETag) of a tag. */
  async getTagEntityState(
    tagId: string,
    options: RequestOptions = {}
  ): Promise<{ readonly etag: string | null; readonly status: number }> {
    const response = await this.send("HEAD", this.tagsPath(tagId), { signal: options.signal });
    return { etag: response.etag, status: response.status };
  }

  /** `GET /tags/{tagId}` — details of a tag. */
  async getTag(tagId: string, options: RequestOptions = {}): Promise<TagContract> {
    return this.json<TagContract>("GET", this.tagsPath(tagId), { signal: options.signal });
  }

  /** `PUT /tags/{tagId}` — creates or updates a tag. */
  async createOrUpdateTag(
    tagId: string,
    body: TagContract,
    options: ConditionalOptions = {}
  ): Promise<TagContract> {
    return this.json<TagContract>("PUT", this.tagsPath(tagId), {
      body,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `PATCH /tags/{tagId}` — updates the details of a tag. */
  async updateTag(tagId: string, body: TagContract, options: ConditionalOptions = {}): Promise<TagContract> {
    return this.json<TagContract>("PATCH", this.tagsPath(tagId), {
      body,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `DELETE /tags/{tagId}` — deletes a tag. */
  async deleteTag(tagId: string, options: ConditionalOptions = {}): Promise<void> {
    await this.send("DELETE", this.tagsPath(tagId), { ifMatch: options.ifMatch, signal: options.signal });
  }

  /** `GET /tags/{tagId}/apiLinks` — API links associated with a tag. */
  async listTagApiLinks(
    tagId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<TagApiLinkCollection> {
    return this.json<TagApiLinkCollection>("GET", this.tagsPath(tagId, "apiLinks"), {
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /tags/{tagId}/apiLinks/{apiLinkId}` — one API link of a tag. */
  async getTagApiLink(tagId: string, apiLinkId: string, options: RequestOptions = {}): Promise<TagApiLinkContract> {
    return this.json<TagApiLinkContract>("GET", this.tagsPath(tagId, "apiLinks", apiLinkId), {
      signal: options.signal,
    });
  }

  /** `PUT /tags/{tagId}/apiLinks/{apiLinkId}` — adds an API to a tag. */
  async createOrUpdateTagApiLink(
    tagId: string,
    apiLinkId: string,
    body: TagApiLinkContract,
    options: RequestOptions = {}
  ): Promise<TagApiLinkContract> {
    return this.json<TagApiLinkContract>("PUT", this.tagsPath(tagId, "apiLinks", apiLinkId), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /tags/{tagId}/apiLinks/{apiLinkId}` — removes an API from a tag. */
  async deleteTagApiLink(tagId: string, apiLinkId: string, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", this.tagsPath(tagId, "apiLinks", apiLinkId), { signal: options.signal });
  }

  /** `GET /tags/{tagId}/operationLinks` — operation links associated with a tag. */
  async listTagOperationLinks(
    tagId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<TagOperationLinkCollection> {
    return this.json<TagOperationLinkCollection>("GET", this.tagsPath(tagId, "operationLinks"), {
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /tags/{tagId}/operationLinks/{operationLinkId}` — one operation link of a tag. */
  async getTagOperationLink(
    tagId: string,
    operationLinkId: string,
    options: RequestOptions = {}
  ): Promise<TagOperationLinkContract> {
    return this.json<TagOperationLinkContract>("GET", this.tagsPath(tagId, "operationLinks", operationLinkId), {
      signal: options.signal,
    });
  }

  /** `PUT /tags/{tagId}/operationLinks/{operationLinkId}` — adds an operation to a tag. */
  async createOrUpdateTagOperationLink(
    tagId: string,
    operationLinkId: string,
    body: TagOperationLinkContract,
    options: RequestOptions = {}
  ): Promise<TagOperationLinkContract> {
    return this.json<TagOperationLinkContract>("PUT", this.tagsPath(tagId, "operationLinks", operationLinkId), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /tags/{tagId}/operationLinks/{operationLinkId}` — removes an operation from a tag. */
  async deleteTagOperationLink(
    tagId: string,
    operationLinkId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", this.tagsPath(tagId, "operationLinks", operationLinkId), { signal: options.signal });
  }

  /** `GET /tags/{tagId}/productLinks` — product links associated with a tag. */
  async listTagProductLinks(
    tagId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<TagProductLinkCollection> {
    return this.json<TagProductLinkCollection>("GET", this.tagsPath(tagId, "productLinks"), {
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /tags/{tagId}/productLinks/{productLinkId}` — one product link of a tag. */
  async getTagProductLink(
    tagId: string,
    productLinkId: string,
    options: RequestOptions = {}
  ): Promise<TagProductLinkContract> {
    return this.json<TagProductLinkContract>("GET", this.tagsPath(tagId, "productLinks", productLinkId), {
      signal: options.signal,
    });
  }

  /** `PUT /tags/{tagId}/productLinks/{productLinkId}` — adds a product to a tag. */
  async createOrUpdateTagProductLink(
    tagId: string,
    productLinkId: string,
    body: TagProductLinkContract,
    options: RequestOptions = {}
  ): Promise<TagProductLinkContract> {
    return this.json<TagProductLinkContract>("PUT", this.tagsPath(tagId, "productLinks", productLinkId), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /tags/{tagId}/productLinks/{productLinkId}` — removes a product from a tag. */
  async deleteTagProductLink(tagId: string, productLinkId: string, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", this.tagsPath(tagId, "productLinks", productLinkId), { signal: options.signal });
  }

  private async json<T>(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown; ifMatch?: string; signal?: AbortSignal }
  ): Promise<T> {
    const response = await this.send(method, path, init);
    return response.data as T;
  }

  private async send(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown; ifMatch?: string; signal?: AbortSignal }
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(init.query ?? {}) });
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
        if (this.subscriptionKey) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.subscriptionKey));
        }
        if (this.bearerToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (init.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(init.ifMatch));
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          payload = JSON.stringify(init.body);
          headers.set("Content-Type", "application/json");
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed };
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
