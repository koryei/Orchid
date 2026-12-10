/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend
 * Resource Provider (`2021-01-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends",
    operationId: "Backend_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}",
    operationId: "Backend_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendId}/reconnect",
    operationId: "Backend_Reconnect",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Backend entity type. */
export type BackendType = "Pool" | "Single";

/** Backend credentials scheme. */
export type BackendAuthorizationScheme = "Basic" | "Bearer";

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Backend credentials to authenticate to the backend. */
export interface BackendCredentialsContract {
  readonly certificate?: readonly string[];
  readonly header?: Readonly<Record<string, readonly string[]>>;
  readonly query?: Readonly<Record<string, readonly string[]>>;
  readonly authorization?: {
    readonly scheme?: BackendAuthorizationScheme;
    readonly parameter?: string;
  };
}

/** Properties of a backend proxy. */
export interface BackendProxyContract {
  readonly url?: string;
  readonly username?: string;
  readonly password?: string;
}

/** Properties of a backend TLS configuration. */
export interface BackendTlsProperties {
  readonly validateCertificateChain?: boolean;
  readonly validateCertificateName?: boolean;
}

/** Backend Properties contract. */
export interface BackendProperties {
  readonly serviceFabricCluster?: Record<string, unknown>;
}

/** Backend details. */
export interface BackendContract extends Resource {
  readonly properties?: {
    readonly title?: string;
    readonly description?: string;
    readonly resourceId?: string;
    readonly protocol?: "http" | "soap";
    readonly url?: string;
    readonly credentials?: BackendCredentialsContract;
    readonly proxy?: BackendProxyContract;
    readonly tls?: BackendTlsProperties;
    readonly properties?: BackendProperties;
  };
}

/** Parameter supplied to Update Backend. */
export interface BackendUpdateParameters {
  readonly properties?: BackendContract["properties"];
}

/** Paged list of backends. */
export interface BackendCollection {
  readonly nextLink?: string;
  readonly value?: readonly BackendContract[];
}

/** Reconnect request parameters. */
export interface BackendReconnectContract extends Resource {
  readonly properties?: {
    readonly after?: string;
  };
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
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
  readonly ifMatch?: string;
}

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single backend entity. */
export interface BackendParams extends ServiceParams {
  readonly backendId: string;
}

/** Optional OData paging/filter parameters for the backend list operation. */
export interface BackendListParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
}

/** Mutating backend request payload. */
export interface BackendUpsertParams extends BackendParams {
  readonly body: BackendContract;
}

/** Update (PATCH) backend request payload. */
export interface BackendUpdateParams extends BackendParams {
  readonly body: BackendUpdateParameters;
}

/** Reconnect request payload. */
export interface BackendReconnectParams extends BackendParams {
  readonly body?: BackendReconnectContract;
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
const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_BASE}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;
const RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

/** One decoded HTTP response with the interesting metadata preserved. */
interface ResponseEnvelope<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function optionalQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null) {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Azure API Management Backend Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const backends = await client.backendListByService({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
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

  /** `GET .../backends` — lists a collection of backends in the specified service instance. */
  async backendListByService(params: BackendListParams, options: RequestOptions = {}): Promise<BackendCollection> {
    const response = await this.request<BackendCollection>(
      "GET",
      BACKENDS_PATH,
      servicePathParams(params),
      optionalQuery({ "$filter": params.filter, "$top": params.top, "$skip": params.skip }),
      options
    );
    return response.data;
  }

  /** `HEAD .../backends/{backendId}` — gets the entity state (Etag) version of the backend. */
  async backendGetEntityTag(params: BackendParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", BACKEND_PATH, this.backendPathParams(params), {}, options);
    return { etag: response.etag };
  }

  /** `GET .../backends/{backendId}` — gets the details of the backend. */
  async backendGet(params: BackendParams, options: RequestOptions = {}): Promise<BackendContract> {
    const response = await this.request<BackendContract>(
      "GET",
      BACKEND_PATH,
      this.backendPathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PUT .../backends/{backendId}` — creates or updates a backend. */
  async backendCreateOrUpdate(params: BackendUpsertParams, options: RequestOptions = {}): Promise<BackendContract> {
    const response = await this.request<BackendContract>(
      "PUT",
      BACKEND_PATH,
      this.backendPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `PATCH .../backends/{backendId}` — updates an existing backend. */
  async backendUpdate(params: BackendUpdateParams, options: RequestOptions = {}): Promise<BackendContract> {
    const response = await this.request<BackendContract>(
      "PATCH",
      BACKEND_PATH,
      this.backendPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `DELETE .../backends/{backendId}` — deletes the specified backend. */
  async backendDelete(params: BackendParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", BACKEND_PATH, this.backendPathParams(params), {}, options);
  }

  /** `POST .../backends/{backendId}/reconnect` — notifies the proxy to reconnect to the backend. */
  async backendReconnect(params: BackendReconnectParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      RECONNECT_PATH,
      this.backendPathParams(params),
      {},
      options,
      params.body
    );
  }

  private backendPathParams(params: BackendParams): Record<string, PathValue> {
    return { ...servicePathParams(params), backendId: params.backendId };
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
    options: RequestOptions,
    body?: unknown
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (options.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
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
