/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend
 * resource provider (`2023-03-01-preview`, ApiManagementClient).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PATH}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;
const RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKENDS_PATH, operationId: "Backend_ListByService" },
  { method: "HEAD", path: BACKEND_PATH, operationId: "Backend_GetEntityTag" },
  { method: "GET", path: BACKEND_PATH, operationId: "Backend_Get" },
  { method: "PUT", path: BACKEND_PATH, operationId: "Backend_CreateOrUpdate" },
  { method: "PATCH", path: BACKEND_PATH, operationId: "Backend_Update" },
  { method: "DELETE", path: BACKEND_PATH, operationId: "Backend_Delete" },
  { method: "POST", path: RECONNECT_PATH, operationId: "Backend_Reconnect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Backend communication protocol. */
export type BackendProtocol = "http" | "soap";

/** Authorization header information. */
export interface BackendAuthorizationHeaderCredentials {
  readonly parameter: string;
  readonly scheme: string;
}

/** Details of the credentials used to connect to a backend. */
export interface BackendCredentialsContract {
  readonly authorization?: BackendAuthorizationHeaderCredentials;
  readonly certificate?: readonly string[];
  readonly header?: Readonly<Record<string, readonly string[]>>;
  readonly query?: Readonly<Record<string, readonly string[]>>;
}

/** X509 certificate name properties. */
export interface X509CertificateName {
  readonly issuerCertificateThumbprint?: string;
  readonly name?: string;
}

/** Properties of the Service Fabric type backend. */
export interface BackendServiceFabricClusterProperties {
  readonly clientCertificateId?: string;
  readonly clientCertificatethumbprint?: string;
  readonly managementEndpoints: readonly string[];
  readonly maxPartitionResolutionRetries?: number;
  readonly serverCertificateThumbprints?: readonly string[];
  readonly serverX509Names?: readonly X509CertificateName[];
}

/** Details of the backend WebProxy server. */
export interface BackendProxyContract {
  readonly password?: string;
  readonly url: string;
  readonly username?: string;
}

/** Properties controlling TLS certificate validation. */
export interface BackendTlsProperties {
  readonly validateCertificateChain?: boolean;
  readonly validateCertificateName?: boolean;
}

/** Properties specific to a backend type. */
export interface BackendProperties {
  readonly serviceFabricCluster?: BackendServiceFabricClusterProperties;
}

/** Backend entity base parameter set. */
export interface BackendBaseParameters {
  readonly credentials?: BackendCredentialsContract;
  readonly description?: string;
  readonly properties?: BackendProperties;
  readonly proxy?: BackendProxyContract;
  readonly resourceId?: string;
  readonly title?: string;
  readonly tls?: BackendTlsProperties;
}

/** Backend entity contract properties. */
export interface BackendContractProperties extends BackendBaseParameters {
  readonly protocol: BackendProtocol;
  readonly url: string;
}

/** Backend details. */
export interface BackendContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: BackendContractProperties;
}

/** Paged list of backends. */
export interface BackendCollection {
  readonly nextLink?: string;
  readonly value?: readonly BackendContract[];
}

/** Backend update parameters. */
export interface BackendUpdateParameters {
  readonly properties?: {
    readonly credentials?: BackendCredentialsContract;
    readonly description?: string;
    readonly properties?: BackendProperties;
    readonly protocol?: BackendProtocol;
    readonly proxy?: BackendProxyContract;
    readonly resourceId?: string;
    readonly title?: string;
    readonly tls?: BackendTlsProperties;
    readonly url?: string;
  };
}

/** Reconnect request contract. */
export interface BackendReconnectContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    /** ISO8601 duration after which the reconnect is initiated (minimum PT2M). */
    readonly after?: string;
  };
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

/** Path parameters shared by every backend operation. */
export interface ServicePathParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Path parameters identifying one backend entity. */
export interface BackendPathParams extends ServicePathParams {
  /** Identifier of the Backend entity. Must be unique in the service instance. */
  backendId: string;
}

/** Parameters for the list operation. */
export interface ListBackendsParams extends ServicePathParams {
  /** OData filter expression over name, title and url. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
}

/** Parameters for the get entity tag operation. */
export interface GetBackendEntityTagParams extends BackendPathParams {}

/** Parameters for the get operation. */
export interface GetBackendParams extends BackendPathParams {}

/** Parameters for the create or update operation. */
export interface CreateOrUpdateBackendParams extends BackendPathParams {
  /** ETag of the entity; required when updating an existing entity. */
  ifMatch?: string;
  /** Create parameters. */
  body: BackendContract;
}

/** Parameters for the update operation. */
export interface UpdateBackendParams extends BackendPathParams {
  /** ETag of the entity, or `*` for unconditional update. */
  ifMatch: string;
  /** Update parameters. */
  body: BackendUpdateParameters;
}

/** Parameters for the delete operation. */
export interface DeleteBackendParams extends BackendPathParams {
  /** ETag of the entity, or `*` for unconditional delete. */
  ifMatch: string;
}

/** Parameters for the reconnect operation. */
export interface ReconnectBackendParams extends BackendPathParams {
  /** Reconnect request parameters. */
  body?: BackendReconnectContract;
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

/** Response metadata returned for HEAD requests. */
export interface EntityState {
  readonly etag: string | null;
  readonly status: number;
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
 * Typed client for the Azure API Management Backend provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.backendListByService({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET .../backends` — lists a collection of backends in the service instance. */
  async backendListByService(
    params: ListBackendsParams,
    options: RequestOptions = {}
  ): Promise<BackendCollection> {
    return this.request<BackendCollection>(
      "GET",
      BACKENDS_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `HEAD .../backends/{backendId}` — gets the entity state (ETag) version. */
  async backendGetEntityTag(
    params: GetBackendEntityTagParams,
    options: RequestOptions = {}
  ): Promise<EntityState> {
    const response = await this.send(
      "HEAD",
      BACKEND_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        backendId: params.backendId,
      },
      {},
      options,
      {}
    );
    return { etag: response.headers.get("ETag"), status: response.status };
  }

  /** `GET .../backends/{backendId}` — gets the details of the specified backend. */
  async backendGet(params: GetBackendParams, options: RequestOptions = {}): Promise<BackendContract> {
    return this.request<BackendContract>(
      "GET",
      BACKEND_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        backendId: params.backendId,
      },
      {},
      options
    );
  }

  /** `PUT .../backends/{backendId}` — creates or updates a backend. */
  async backendCreateOrUpdate(
    params: CreateOrUpdateBackendParams,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.request<BackendContract>(
      "PUT",
      BACKEND_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        backendId: params.backendId,
      },
      {},
      options,
      headers,
      params.body
    );
  }

  /** `PATCH .../backends/{backendId}` — updates an existing backend. */
  async backendUpdate(params: UpdateBackendParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      BACKEND_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        backendId: params.backendId,
      },
      {},
      options,
      { "If-Match": params.ifMatch },
      params.body
    );
  }

  /** `DELETE .../backends/{backendId}` — deletes the specified backend. */
  async backendDelete(params: DeleteBackendParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      BACKEND_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        backendId: params.backendId,
      },
      {},
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `POST .../backends/{backendId}/reconnect` — notifies the proxy to reconnect. */
  async backendReconnect(params: ReconnectBackendParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      RECONNECT_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        backendId: params.backendId,
      },
      {},
      options,
      {},
      params.body
    );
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
    extraHeaders: Record<string, string> = {},
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, options, extraHeaders, body);
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string>,
    body?: unknown
  ): Promise<Response> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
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

        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          await sleep(delay);
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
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
