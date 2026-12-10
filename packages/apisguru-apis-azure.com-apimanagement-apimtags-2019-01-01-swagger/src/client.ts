/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Tags" API
 * (`apisguru-apis-azure.com-apimanagement-apimtags-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const TAGS = `${SERVICE}/tags`;
const TAG = `${TAGS}/{tagId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAGS, operationId: "Tag_ListByService" },
  { method: "DELETE", path: TAG, operationId: "Tag_Delete" },
  { method: "GET", path: TAG, operationId: "Tag_Get" },
  { method: "HEAD", path: TAG, operationId: "Tag_GetEntityState" },
  { method: "PATCH", path: TAG, operationId: "Tag_Update" },
  { method: "PUT", path: TAG, operationId: "Tag_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tag contract Properties. */
export interface TagContractProperties {
  /** Tag name. */
  readonly displayName: string;
}

/** Tag Contract details. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagContractProperties;
}

/** Paged Tag list representation. */
export interface TagCollection {
  readonly value?: readonly TagContract[];
  readonly nextLink?: string;
}

/** Parameters supplied to Create/Update Tag operations. */
export interface TagCreateUpdateParameters {
  readonly properties?: TagContractProperties;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Response of a call that returns an entity together with its `ETag` header. */
export interface EntityResponse<T> {
  readonly etag: string | null;
  readonly value: T;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single tag. */
export interface TagParams extends ServiceParams {
  /** Tag identifier. Must be unique in the current API Management service instance. */
  readonly tagId: string;
}

/** Parameters of the `Tag_ListByService` operation. */
export interface ListTagsParams extends ServiceParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
  /** Scope like `apis`, `products` or `apis/{apiId}`. */
  readonly scope?: string;
}

/** Parameters of the `Tag_Delete` operation. */
export interface DeleteTagParams extends TagParams {
  /** ETag of the entity, or `*` for unconditional update. */
  readonly ifMatch: string;
}

/** Parameters of the `Tag_Update` operation. */
export interface UpdateTagParams extends TagParams {
  /** ETag of the entity, or `*` for unconditional update. */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly parameters: TagCreateUpdateParameters;
}

/** Parameters of the `Tag_CreateOrUpdate` operation. */
export interface CreateOrUpdateTagParams extends TagParams {
  /** ETag of the entity; required when updating an existing entity. */
  readonly ifMatch?: string;
  /** Create parameters. */
  readonly parameters: TagCreateUpdateParameters;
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
const DEFAULT_API_VERSION = "2019-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const TAG_ID_PATTERN = /^[^*#&+:<>?]+$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  const encoded = segment(value, "serviceName");
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return encoded;
}

function tagIdSegment(value: string): string {
  const encoded = segment(value, "tagId");
  if (value.length > 80 || !TAG_ID_PATTERN.test(value)) {
    throw new Error(`Invalid tagId: ${value}`);
  }
  return encoded;
}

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

function servicePath(params: ServiceParams): string {
  return `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`
    .replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
    .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
    .replace("{serviceName}", serviceSegment(params.serviceName));
}

function tagResourcePath(params: TagParams): string {
  return `${servicePath(params)}/tags/${tagIdSegment(params.tagId)}`;
}

/**
 * Typed client for the Azure API Management "Tags" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listTags({ subscriptionId, resourceGroupName, serviceName });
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

  /** Concrete path of the tags collection for the given service. */
  tagsPath(params: ServiceParams): string {
    return `${servicePath(params)}/tags`;
  }

  /** Concrete path of a single tag for the given service. */
  tagPath(params: TagParams): string {
    return tagResourcePath(params);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags` */
  async listTags(params: ListTagsParams, options: RequestOptions = {}): Promise<TagCollection> {
    const raw = await this.request("GET", this.tagsPath(params), {}, options, {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
      scope: params.scope,
    });
    return (raw.body ?? {}) as TagCollection;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}` */
  async getTag(
    params: TagParams,
    options: RequestOptions = {}
  ): Promise<EntityResponse<TagContract>> {
    const raw = await this.request("GET", tagResourcePath(params), {}, options);
    return { etag: raw.etag, value: (raw.body ?? {}) as TagContract };
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}` */
  async getTagEntityState(
    params: TagParams,
    options: RequestOptions = {}
  ): Promise<EntityResponse<undefined>> {
    const raw = await this.request("HEAD", tagResourcePath(params), {}, options);
    return { etag: raw.etag, value: undefined };
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}` */
  async createOrUpdateTag(
    params: CreateOrUpdateTagParams,
    options: RequestOptions = {}
  ): Promise<EntityResponse<TagContract>> {
    const raw = await this.request(
      "PUT",
      tagResourcePath(params),
      { "If-Match": params.ifMatch },
      options,
      undefined,
      params.parameters
    );
    return { etag: raw.etag, value: (raw.body ?? {}) as TagContract };
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}` */
  async updateTag(params: UpdateTagParams, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "PATCH",
      tagResourcePath(params),
      { "If-Match": params.ifMatch },
      options,
      undefined,
      params.parameters
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags/{tagId}` */
  async deleteTag(params: DeleteTagParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", tagResourcePath(params), { "If-Match": params.ifMatch }, options);
  }

  private async request(
    method: string,
    path: string,
    headerParams: Record<string, QueryValue>,
    options: RequestOptions,
    query: Record<string, QueryValue> = {},
    body?: unknown
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...query,
    });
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        for (const [key, value] of Object.entries(headerParams)) {
          if (value !== undefined && value !== null && value !== "") {
            headers.set(key, sanitizeHeaderValue(String(value)));
          }
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
