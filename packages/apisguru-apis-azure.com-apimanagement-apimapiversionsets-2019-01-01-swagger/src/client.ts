/**
 * Zero-dependency TypeScript SDK for the Azure API Management API Version Set
 * resource provider
 * (`apisguru-apis-azure.com-apimanagement-apimapiversionsets-2019-01-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets",
    operationId: "ApiVersionSet_ListByService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_GetEntityTag",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
    operationId: "ApiVersionSet_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Where the API version identifier is located in an HTTP request. */
export type VersioningScheme = "Segment" | "Query" | "Header";

/** The Resource definition shared by every Azure resource payload. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Base parameters of an API Version Set. */
export interface ApiVersionSetBaseParameters {
  readonly description?: string;
  readonly versionHeaderName?: string;
  readonly versionQueryName?: string;
}

/** Properties of an API Version Set contract. */
export interface ApiVersionSetContractProperties extends ApiVersionSetBaseParameters {
  readonly displayName: string;
  readonly versioningScheme: VersioningScheme;
}

/** Api Version Set Contract details. */
export interface ApiVersionSetContract extends ResourceContract {
  readonly properties?: ApiVersionSetContractProperties;
}

/** Properties used to create or update an API Version Set. */
export interface ApiVersionSetUpdateParametersProperties extends ApiVersionSetBaseParameters {
  readonly displayName?: string;
  readonly versioningScheme?: VersioningScheme;
}

/** Parameters to update or create an Api Version Set Contract. */
export interface ApiVersionSetUpdateParameters {
  readonly properties?: ApiVersionSetUpdateParametersProperties;
}

/** Paged Api Version Set list representation. */
export interface ApiVersionSetListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApiVersionSetContract[];
}

/** Property-level error detail. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Path parameters identifying an API Management service instance. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying a single API Version Set. */
export interface VersionSetParams extends ServiceParams {
  versionSetId: string;
}

/** Query parameters of the list operation. */
export interface ListQuery {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
const DEFAULT_API_VERSION = "2019-01-01";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";
const VERSION_SET_PATH = `${SERVICE_PATH}/{versionSetId}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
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

/** Result of an operation that may answer `204 No Content`. */
export interface NoContentResult {
  readonly status: number;
}

/**
 * Typed client for the Azure API Management API Version Set resource.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const sets = await client.apiVersionSetListByService({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET .../apiVersionSets` — lists the API Version Sets of a service. */
  async apiVersionSetListByService(
    params: ServiceParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<ApiVersionSetListResult> {
    return this.request<ApiVersionSetListResult>("GET", SERVICE_PATH, { ...params }, {
      $filter: query.filter,
      $top: query.top,
      $skip: query.skip,
    }, options);
  }

  /** `GET .../apiVersionSets/{versionSetId}` — gets one API Version Set, including its ETag. */
  async apiVersionSetGet(
    params: VersionSetParams,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract & { readonly etag?: string }> {
    const response = await this.send("GET", VERSION_SET_PATH, { ...params }, {}, undefined, options);
    const etag = response.headers.get("ETag") ?? undefined;
    const body = response.body as ApiVersionSetContract | undefined;
    return { ...(body ?? {}), etag };
  }

  /** `HEAD .../apiVersionSets/{versionSetId}` — gets the entity state (ETag) version. */
  async apiVersionSetGetEntityTag(params: VersionSetParams, options: RequestOptions = {}): Promise<string | undefined> {
    const response = await this.send("HEAD", VERSION_SET_PATH, { ...params }, {}, undefined, options);
    return response.headers.get("ETag") ?? undefined;
  }

  /** `PUT .../apiVersionSets/{versionSetId}` — creates or updates an API Version Set. */
  async apiVersionSetCreateOrUpdate(
    params: VersionSetParams,
    body: ApiVersionSetContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract & { readonly etag?: string }> {
    const response = await this.send("PUT", VERSION_SET_PATH, { ...params }, {}, body, options, ifMatch);
    const etag = response.headers.get("ETag") ?? undefined;
    const parsed = response.body as ApiVersionSetContract | undefined;
    return { ...(parsed ?? {}), etag };
  }

  /** `PATCH .../apiVersionSets/{versionSetId}` — updates an API Version Set. */
  async apiVersionSetUpdate(
    params: VersionSetParams,
    body: ApiVersionSetUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<NoContentResult> {
    const response = await this.send("PATCH", VERSION_SET_PATH, { ...params }, {}, body, options, ifMatch);
    return { status: response.status };
  }

  /** `DELETE .../apiVersionSets/{versionSetId}` — deletes an API Version Set. */
  async apiVersionSetDelete(
    params: VersionSetParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<NoContentResult> {
    const response = await this.send("DELETE", VERSION_SET_PATH, { ...params }, {}, undefined, options, ifMatch);
    return { status: response.status };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, undefined, options);
    return response.body as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    ifMatch?: string
  ): Promise<{ status: number; headers: Headers; body: unknown }> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
