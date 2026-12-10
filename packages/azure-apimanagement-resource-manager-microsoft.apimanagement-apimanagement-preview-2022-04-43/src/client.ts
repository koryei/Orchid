/**
 * Zero-dependency TypeScript SDK for the Azure API Management ApiVersionSet
 * service (2022-04-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const VERSION_SETS_PATH = `${SERVICE_BASE}/apiVersionSets`;
const VERSION_SET_PATH = `${VERSION_SETS_PATH}/{versionSetId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: VERSION_SETS_PATH, operationId: "ApiVersionSet_ListByService" },
  { method: "HEAD", path: VERSION_SET_PATH, operationId: "ApiVersionSet_GetEntityTag" },
  { method: "GET", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Get" },
  { method: "PUT", path: VERSION_SET_PATH, operationId: "ApiVersionSet_CreateOrUpdate" },
  { method: "PATCH", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Update" },
  { method: "DELETE", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Versioning scheme applied to the APIs grouped by a version set. */
export type VersioningScheme = "Segment" | "Query" | "Header";

/** Api Version Set base contract. */
export interface ApiVersionSetContractDetails {
  readonly description?: string;
  readonly versionHeaderName?: string;
  readonly versionQueryName?: string;
  readonly versioningScheme?: VersioningScheme;
}

/** Api Version Set contract. */
export interface ApiVersionSetContract extends ApiVersionSetContractDetails {
  readonly displayName: string;
  readonly versioningScheme: VersioningScheme;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Parameters to create or update an Api Version Set. */
export interface ApiVersionSetUpdateParameters {
  readonly description?: string;
  readonly displayName?: string;
  readonly versionHeaderName?: string;
  readonly versionQueryName?: string;
  readonly versioningScheme?: VersioningScheme;
}

/** Paged Api Version Set list representation. */
export interface ApiVersionSetCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ApiVersionSetContract[];
}

/** Error Field contract. */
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

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the Api Version Set entity routes. */
export interface VersionSetParams extends ServiceParams {
  readonly versionSetId: string;
}

/** OData paging parameters accepted by the list operation. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly etag: string | null;

  constructor(message: string, status: number, body: unknown, etag: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.etag = etag;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

type ResponseType = "json" | "text" | "header";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly responseType?: ResponseType;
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

function parseBody(text: string, ok: boolean, status: number, responseType: ResponseType): unknown {
  if (responseType === "header" || text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function versionSetPathParams(params: VersionSetParams): Record<string, PathValue> {
  return { ...servicePathParams(params), versionSetId: params.versionSetId };
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management ApiVersionSet service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const sets = await client.apiVersionSetListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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

  /** `GET .../apiVersionSets` — lists a collection of API Version Sets in the service instance. */
  async apiVersionSetListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiVersionSetCollection> {
    return this.request<ApiVersionSetCollection>("GET", VERSION_SETS_PATH, {
      pathParams: servicePathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../apiVersionSets/{versionSetId}` — gets the entity state (Etag) version. */
  async apiVersionSetGetEntityTag(params: VersionSetParams, options: RequestOptions = {}): Promise<string | undefined> {
    return this.request<string | undefined>("HEAD", VERSION_SET_PATH, {
      pathParams: versionSetPathParams(params),
      responseType: "header",
      options,
    });
  }

  /** `GET .../apiVersionSets/{versionSetId}` — gets the details of the Api Version Set. */
  async apiVersionSetGet(params: VersionSetParams, options: RequestOptions = {}): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>("GET", VERSION_SET_PATH, {
      pathParams: versionSetPathParams(params),
      options,
    });
  }

  /** `PUT .../apiVersionSets/{versionSetId}` — creates or updates an Api Version Set. */
  async apiVersionSetCreateOrUpdate(
    params: VersionSetParams,
    body: ApiVersionSetContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>("PUT", VERSION_SET_PATH, {
      pathParams: versionSetPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PATCH .../apiVersionSets/{versionSetId}` — updates the details of the Api VersionSet. */
  async apiVersionSetUpdate(
    params: VersionSetParams,
    body: ApiVersionSetUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<ApiVersionSetContract> {
    return this.request<ApiVersionSetContract>("PATCH", VERSION_SET_PATH, {
      pathParams: versionSetPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../apiVersionSets/{versionSetId}` — deletes a specific Api Version Set. */
  async apiVersionSetDelete(params: VersionSetParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", VERSION_SET_PATH, {
      pathParams: versionSetPathParams(params),
      headers: { "If-Match": ifMatch },
      responseType: "header",
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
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
        headers.set("Accept", responseType === "text" ? "*/*" : JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const etag = response.headers.get("ETag") ?? undefined;
        const text = responseType === "header" ? "" : await response.text();
        const parsed = parseBody(text, response.ok, response.status, responseType);

        if (response.ok) {
          return (responseType === "header" ? etag : parsed) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed,
          etag ?? null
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
