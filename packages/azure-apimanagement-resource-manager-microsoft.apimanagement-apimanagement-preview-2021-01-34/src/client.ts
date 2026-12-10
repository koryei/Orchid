/**
 * Zero-dependency TypeScript SDK for the Azure API Management API Version Set
 * service, generated from the OpenAPI 3.0 document
 * `azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-34`.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the version set collection resource. */
export const VERSION_SET_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";

/** Path of a single version set resource. */
export const VERSION_SET_ITEM_PATH = `${VERSION_SET_COLLECTION_PATH}/{versionSetId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VERSION_SET_COLLECTION_PATH, operationId: "ApiVersionSet_ListByService" },
  { method: "DELETE", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_Delete" },
  { method: "GET", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_Get" },
  { method: "HEAD", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_GetEntityTag" },
  { method: "PATCH", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_Update" },
  { method: "PUT", path: VERSION_SET_ITEM_PATH, operationId: "ApiVersionSet_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: URL, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Scheme used to transport the API version identifier. */
export type VersioningScheme = "Segment" | "Query" | "Header";

/** Base parameters shared by create and update payloads. */
export interface ApiVersionSetEntityBase {
  description?: string;
  versionHeaderName?: string;
  versionQueryName?: string;
}

/** Properties of an API Version Set. */
export interface ApiVersionSetContractProperties extends ApiVersionSetEntityBase {
  displayName: string;
  versioningScheme: VersioningScheme;
}

/** API Version Set contract returned by the service. */
export interface ApiVersionSetContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: ApiVersionSetContractProperties;
}

/** Properties accepted by the update (PATCH) operation. */
export interface ApiVersionSetUpdateParametersProperties extends ApiVersionSetEntityBase {
  displayName?: string;
  versioningScheme?: VersioningScheme;
}

/** Payload accepted by `PATCH` on a version set. */
export interface ApiVersionSetUpdateParameters {
  properties?: ApiVersionSetUpdateParametersProperties;
}

/** Payload accepted by `PUT` on a version set. */
export interface ApiVersionSetCreateParameters {
  properties?: ApiVersionSetContractProperties;
}

/** Paged list of API Version Sets. */
export interface ApiVersionSetCollection {
  value?: ApiVersionSetContract[];
  nextLink?: string;
}

/** Property-level error detail. */
export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  code?: string;
  message?: string;
  details?: ErrorFieldContract[];
}

/** Error response describing a failed operation. */
export interface ErrorResponse {
  error?: ErrorBodyContract;
}

/** Entity tag snapshot returned by the `HEAD` operation. */
export interface EntityTagResult {
  etag: string | null;
  status: number;
}

/** Parameters identifying a service instance. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters identifying a single version set. */
export interface VersionSetScope extends ServiceScope {
  versionSetId: string;
}

/** Paging and filtering options of the list operation. */
export interface ListOptions {
  filter?: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token or token provider for the `Authorization` header. */
  token?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and transport failures (default 2). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface HttpResult<T> {
  data: T;
  etag: string | null;
  status: number;
}

interface RequestInit2 {
  pathParams: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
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

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

function scopeOf(params: ServiceScope & { versionSetId?: string }): Record<string, string> {
  const scope: Record<string, string> = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
  if (params.versionSetId !== undefined) {
    scope["versionSetId"] = params.versionSetId;
  }
  return scope;
}

/**
 * Typed client for the Azure API Management API Version Set API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const sets = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: ClientOptions["token"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? (globalThis.fetch as unknown as FetchLike);
  }

  /** Build a same-origin URL for a known endpoint path (SSRF-safe). */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(path, pathParams);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /apiVersionSets` — lists the API Version Sets of a service instance. */
  async listByService(
    params: ServiceScope & ListOptions,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetCollection> {
    const result = await this.request<ApiVersionSetCollection>("GET", VERSION_SET_COLLECTION_PATH, {
      pathParams: scopeOf(params),
      query: {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      signal: options.signal,
    });
    return result.data;
  }

  /** `DELETE /apiVersionSets/{versionSetId}` — deletes a specific version set. */
  async delete(
    params: VersionSetScope & { ifMatch: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>("DELETE", VERSION_SET_ITEM_PATH, {
      pathParams: scopeOf(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `GET /apiVersionSets/{versionSetId}` — gets a version set by identifier. */
  async get(
    params: VersionSetScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    const result = await this.request<ApiVersionSetContract>("GET", VERSION_SET_ITEM_PATH, {
      pathParams: scopeOf(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
    return result.data;
  }

  /** `HEAD /apiVersionSets/{versionSetId}` — gets the entity state (ETag) version. */
  async getEntityTag(
    params: VersionSetScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const result = await this.request<void>("HEAD", VERSION_SET_ITEM_PATH, {
      pathParams: scopeOf(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
    return { etag: result.etag, status: result.status };
  }

  /** `PATCH /apiVersionSets/{versionSetId}` — updates an existing version set. */
  async update(
    params: VersionSetScope & {
      ifMatch: string;
      body: ApiVersionSetUpdateParameters;
      apiVersion?: string;
    },
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    const result = await this.request<ApiVersionSetContract>("PATCH", VERSION_SET_ITEM_PATH, {
      pathParams: scopeOf(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      signal: options.signal,
    });
    return result.data;
  }

  /** `PUT /apiVersionSets/{versionSetId}` — creates or updates a version set. */
  async createOrUpdate(
    params: VersionSetScope & {
      body: ApiVersionSetCreateParameters;
      ifMatch?: string;
      apiVersion?: string;
    },
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    const result = await this.request<ApiVersionSetContract>("PUT", VERSION_SET_ITEM_PATH, {
      pathParams: scopeOf(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers,
      body: params.body,
      signal: options.signal,
    });
    return result.data;
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.token;
    if (token === undefined) {
      return undefined;
    }
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private async request<T>(method: string, path: string, init: RequestInit2): Promise<HttpResult<T>> {
    const url = this.buildUrl(path, init.pathParams, init.query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (init.signal?.aborted === true) {
        controller.abort();
      }
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const auth = await this.authHeader();
        if (auth !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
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
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { data: parsed as T, etag, status: response.status };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
