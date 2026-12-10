/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-20`).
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAGS_PATH, operationId: "Tag_ListByService" },
  { method: "HEAD", path: TAG_PATH, operationId: "Tag_GetEntityState" },
  { method: "GET", path: TAG_PATH, operationId: "Tag_Get" },
  { method: "PUT", path: TAG_PATH, operationId: "Tag_CreateOrUpdate" },
  { method: "PATCH", path: TAG_PATH, operationId: "Tag_Update" },
  { method: "DELETE", path: TAG_PATH, operationId: "Tag_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every tag operation. */
export interface TagPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  tagId: string;
}

/** Path parameters of the collection operations. */
export type TagsPathParams = Omit<TagPathParams, "tagId">;

/** Tag properties returned by the service. */
export interface TagContractProperties {
  readonly displayName: string;
}

/** A tag entity as returned by the API Management service. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagContractProperties;
}

/** Paged collection of tags. */
export interface TagCollection {
  readonly value?: readonly TagContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Body accepted by create/update operations. */
export interface TagCreateUpdateParameters {
  readonly properties: TagContractProperties;
}

/** Query filters accepted by {@link OrchidClient.listTags}. */
export interface ListTagsParams extends TagsPathParams {
  /** OData filter, e.g. `name eq 'my-tag'`. */
  filter?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** Scope like `apis`, `products` or `apis/{apiId}`. */
  scope?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription key sent as `Ocp-Apim-Subscription-Key`. */
  subscriptionKey?: string;
  /** API version query value (default `2019-12-01-preview`). */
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

/** Options of the conditional write operations. */
export interface ConditionalOptions extends RequestOptions {
  /** `If-Match` header, usually the ETag from a previous read. */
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management Tag API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.AZURE_KEY });
 * const tags = await client.listTags({ subscriptionId: "s", resourceGroupName: "rg", serviceName: "svc" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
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

  /** `GET .../tags` — lists tags of a service instance. */
  async listTags(params: ListTagsParams, options: RequestOptions = {}): Promise<TagCollection> {
    return this.request<TagCollection>(
      "GET",
      TAGS_PATH,
      this.tagsPath(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip, scope: params.scope },
      undefined,
      options
    );
  }

  /** `HEAD .../tags/{tagId}` — entity state version returned as an ETag. */
  async getTagEntityState(params: TagPathParams, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.send("HEAD", TAG_PATH, this.tagPath(params), {}, undefined, options);
    return response.headers.get("ETag");
  }

  /** `GET .../tags/{tagId}` — tag details. */
  async getTag(params: TagPathParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("GET", TAG_PATH, this.tagPath(params), {}, undefined, options);
  }

  /** `PUT .../tags/{tagId}` — creates or updates a tag. */
  async createOrUpdateTag(
    params: TagPathParams,
    body: TagCreateUpdateParameters,
    options: ConditionalOptions = {}
  ): Promise<TagContract> {
    return this.request<TagContract>("PUT", TAG_PATH, this.tagPath(params), {}, body, options);
  }

  /** `PATCH .../tags/{tagId}` — updates a tag. Requires `If-Match`. */
  async updateTag(
    params: TagPathParams,
    body: TagCreateUpdateParameters,
    options: ConditionalOptions = {}
  ): Promise<void> {
    await this.request<void>("PATCH", TAG_PATH, this.tagPath(params), {}, body, options);
  }

  /** `DELETE .../tags/{tagId}` — deletes a tag. Requires `If-Match`. */
  async deleteTag(params: TagPathParams, options: ConditionalOptions = {}): Promise<void> {
    await this.request<void>("DELETE", TAG_PATH, this.tagPath(params), {}, undefined, options);
  }

  private tagsPath(params: TagsPathParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private tagPath(params: TagPathParams): Record<string, string> {
    return { ...this.tagsPath(params), tagId: params.tagId };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: ConditionalOptions
  ): Promise<T> {
    const response = await this.send(method, template, pathParams, query, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: ConditionalOptions
  ): Promise<Response> {
    const url = this.buildUrl(fillPath(template, pathParams), { "api-version": this.apiVersion, ...query });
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
        if (this.subscriptionKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.subscriptionKey));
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
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await response.text();
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parseBody(text, false)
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
