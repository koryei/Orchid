/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Tag"
 * resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-24`).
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

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Tag contract properties. */
export interface TagContractProperties {
  /** Tag name. */
  readonly displayName: string;
}

/** Tag contract details. */
export interface TagContract extends ResourceContract {
  readonly properties?: TagContractProperties;
}

/** Paged Tag list representation. */
export interface TagCollection {
  readonly nextLink?: string;
  readonly value?: readonly TagContract[];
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
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Common path parameters for the tags collection route. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Common path parameters for a single tag route. */
export interface TagScopeParams extends ServiceScopeParams {
  /** Tag identifier. Must be unique in the current API Management service instance. */
  tagId: string;
}

/** Parameters for {@link OrchidClient.tagListByService}. */
export interface ListByServiceParams extends ServiceScopeParams {
  /** OData filter over `name` and `displayName`. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
  /** Scope like 'apis', 'products' or 'apis/{apiId}'. */
  scope?: string;
}

/** Parameters for {@link OrchidClient.tagGet}, {@link OrchidClient.tagGetEntityState} and {@link OrchidClient.tagDelete}. */
export interface TagIdParams extends TagScopeParams {
  /** ETag of the entity; required for delete and update, optional on create. */
  ifMatch?: string;
}

/** Parameters for {@link OrchidClient.tagCreateOrUpdate}. */
export interface TagCreateOrUpdateParams extends TagIdParams {
  /** Create parameters. */
  body: TagCreateUpdateParameters;
}

/** Parameters for {@link OrchidClient.tagUpdate}. */
export interface TagUpdateParams extends TagIdParams {
  /** Update parameters. */
  body: TagCreateUpdateParameters;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Result of a HEAD request: the response headers of the entity state probe. */
export interface EntityState {
  /** Current entity state version. */
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestSpec {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management Tag provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.tagListByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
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

  /** `GET .../tags` — lists a collection of tags defined within a service instance. */
  async tagListByService(params: ListByServiceParams, options: RequestOptions = {}): Promise<TagCollection> {
    return this.request<TagCollection>({
      method: "GET",
      pathTemplate: TAGS_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      query: {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        scope: params.scope,
      },
      options,
    });
  }

  /** `HEAD .../tags/{tagId}` — gets the entity state version of the tag. */
  async tagGetEntityState(params: TagIdParams, options: RequestOptions = {}): Promise<EntityState> {
    const response = await this.send({
      method: "HEAD",
      pathTemplate: TAG_PATH,
      pathParams: this.tagPath(params),
      query: {},
      options,
    });
    return { etag: response.headers.get("ETag") };
  }

  /** `GET .../tags/{tagId}` — gets the details of the tag specified by its identifier. */
  async tagGet(params: TagIdParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>({
      method: "GET",
      pathTemplate: TAG_PATH,
      pathParams: this.tagPath(params),
      query: {},
      options,
    });
  }

  /** `PUT .../tags/{tagId}` — creates (or updates) a tag. */
  async tagCreateOrUpdate(
    params: TagCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<TagContract | undefined> {
    return this.request<TagContract | undefined>({
      method: "PUT",
      pathTemplate: TAG_PATH,
      pathParams: this.tagPath(params),
      query: {},
      headers: this.ifMatchHeader(params.ifMatch, false),
      body: params.body,
      options,
    });
  }

  /** `PATCH .../tags/{tagId}` — updates the details of the tag specified by its identifier. */
  async tagUpdate(params: TagUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>({
      method: "PATCH",
      pathTemplate: TAG_PATH,
      pathParams: this.tagPath(params),
      query: {},
      headers: this.ifMatchHeader(params.ifMatch, true),
      body: params.body,
      options,
    });
  }

  /** `DELETE .../tags/{tagId}` — deletes a specific tag of the service instance. */
  async tagDelete(params: TagIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      pathTemplate: TAG_PATH,
      pathParams: this.tagPath(params),
      query: {},
      headers: this.ifMatchHeader(params.ifMatch, true),
      options,
    });
  }

  private tagPath(params: TagScopeParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      tagId: params.tagId,
    };
  }

  private ifMatchHeader(ifMatch: string | undefined, required: boolean): Record<string, string> {
    if (ifMatch === undefined || ifMatch === "") {
      if (required) {
        throw new Error("Missing required If-Match header value");
      }
      return {};
    }
    return { "If-Match": ifMatch };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const response = await this.send(spec);
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async send(spec: RequestSpec): Promise<Response> {
    const url = this.buildUrl(spec.pathTemplate, spec.pathParams, {
      ...spec.query,
      "api-version": spec.options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      const signal = spec.options.signal;
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.pathTemplate}`);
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
