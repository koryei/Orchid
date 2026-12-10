/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend REST API
 * (`apisguru-apis-azure.com-apimanagement-apimbackends-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PREFIX}/backends`;
const BACKEND_ITEM_PATH = `${BACKENDS_PATH}/{backendId}`;
const BACKEND_RECONNECT_PATH = `${BACKEND_ITEM_PATH}/reconnect`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKENDS_PATH, operationId: "Backend_ListByService" },
  { method: "DELETE", path: BACKEND_ITEM_PATH, operationId: "Backend_Delete" },
  { method: "GET", path: BACKEND_ITEM_PATH, operationId: "Backend_Get" },
  { method: "HEAD", path: BACKEND_ITEM_PATH, operationId: "Backend_GetEntityTag" },
  { method: "PATCH", path: BACKEND_ITEM_PATH, operationId: "Backend_Update" },
  { method: "PUT", path: BACKEND_ITEM_PATH, operationId: "Backend_CreateOrUpdate" },
  { method: "POST", path: BACKEND_RECONNECT_PATH, operationId: "Backend_Reconnect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Backend communication protocol. */
export type BackendProtocol = "http" | "soap";

/** Resource envelope of an Api Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Authorization header information. */
export interface BackendAuthorizationHeaderCredentials {
  scheme: string;
  parameter: string;
}

/** Details of the Credentials used to connect to Backend. */
export interface BackendCredentialsContract {
  certificate?: string[];
  header?: Record<string, string[]>;
  query?: Record<string, string[]>;
  authorization?: BackendAuthorizationHeaderCredentials;
}

/** Properties of server X509Names. */
export interface X509CertificateName {
  name?: string;
  issuerCertificateThumbprint?: string;
}

/** Properties of the Service Fabric Type Backend. */
export interface BackendServiceFabricClusterProperties {
  clientCertificatethumbprint: string;
  managementEndpoints: string[];
  maxPartitionResolutionRetries?: number;
  serverCertificateThumbprints?: string[];
  serverX509Names?: X509CertificateName[];
}

/** Properties specific to the Backend Type. */
export interface BackendProperties {
  serviceFabricCluster?: BackendServiceFabricClusterProperties;
}

/** Details of the Backend WebProxy Server to use in the Request to Backend. */
export interface BackendProxyContract {
  url: string;
  username?: string;
  password?: string;
}

/** Properties controlling TLS Certificate Validation. */
export interface BackendTlsProperties {
  validateCertificateChain?: boolean;
  validateCertificateName?: boolean;
}

/** Backend entity base Parameter set. */
export interface BackendBaseParameters {
  title?: string;
  description?: string;
  resourceId?: string;
  properties?: BackendProperties;
  credentials?: BackendCredentialsContract;
  proxy?: BackendProxyContract;
  tls?: BackendTlsProperties;
}

/** Parameters supplied to the Create Backend operation. */
export interface BackendContractProperties extends BackendBaseParameters {
  url: string;
  protocol: BackendProtocol;
}

/** Backend details. */
export interface BackendContract extends Resource {
  properties?: BackendContractProperties;
}

/** Parameters supplied to the Update Backend operation. */
export interface BackendUpdateParameters {
  properties?: BackendBaseParameters & Partial<Pick<BackendContractProperties, "url" | "protocol">>;
}

/** Paged Backend list representation. */
export interface BackendCollection {
  readonly value?: readonly BackendContract[];
  readonly nextLink?: string;
}

/** Reconnect request parameters. */
export interface BackendReconnectContract extends Resource {
  properties?: {
    /** Duration in ISO8601 format after which reconnect will be initiated. */
    after?: string;
  };
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Path parameters shared by every Backend operation. */
export interface ServicePathParams {
  /** Subscription id; falls back to the client-level `subscriptionId` when omitted. */
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of the operations bound to a single backend. */
export interface BackendPathParams extends ServicePathParams {
  backendId: string;
}

/** Parameters of the backend list operation. */
export interface BackendListParams extends ServicePathParams {
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters of the backend read/delete/head operations. */
export interface BackendIdParams extends BackendPathParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  ifMatch?: string;
}

/** Parameters of the backend create/update operation. */
export interface BackendUpsertParams extends BackendPathParams {
  body: BackendContract;
  ifMatch?: string;
}

/** Parameters of the backend update operation. */
export interface BackendUpdateParams extends BackendPathParams {
  body: BackendUpdateParameters;
  ifMatch: string;
}

/** Parameters of the backend reconnect operation. */
export interface BackendReconnectParams extends BackendPathParams {
  body?: BackendReconnectContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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

/** A decoded response value paired with the `ETag` response header. */
export interface HeaderAwareResult<T> {
  readonly value: T;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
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

/**
 * Typed client for the Azure API Management Backend REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const backends = await client.backendsList({ resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET .../backends` — lists a collection of backends in the service instance. */
  async backendsList(
    params: BackendListParams,
    options: RequestOptions = {}
  ): Promise<BackendCollection> {
    return this.request<BackendCollection>(
      "GET",
      BACKENDS_PATH,
      this.servicePath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      options
    );
  }

  /** `GET .../backends/{backendId}` — gets the details of one backend. */
  async backendGet(
    params: BackendPathParams,
    options: RequestOptions = {}
  ): Promise<HeaderAwareResult<BackendContract>> {
    return this.requestWithEtag<BackendContract>(
      "GET",
      BACKEND_ITEM_PATH,
      this.backendPath(params),
      {},
      undefined,
      options
    );
  }

  /** `HEAD .../backends/{backendId}` — gets the entity state (Etag) version. */
  async backendGetEntityTag(
    params: BackendPathParams,
    options: RequestOptions = {}
  ): Promise<string | null> {
    return this.requestVoid(
      "HEAD",
      BACKEND_ITEM_PATH,
      this.backendPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../backends/{backendId}` — deletes the specified backend. */
  async backendDelete(params: BackendIdParams, options: RequestOptions = {}): Promise<void> {
    await this.requestVoid(
      "DELETE",
      BACKEND_ITEM_PATH,
      this.backendPath(params),
      {},
      undefined,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../backends/{backendId}` — updates an existing backend. */
  async backendUpdate(params: BackendUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.requestVoid(
      "PATCH",
      BACKEND_ITEM_PATH,
      this.backendPath(params),
      {},
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../backends/{backendId}` — creates or updates a backend. */
  async backendCreateOrUpdate(
    params: BackendUpsertParams,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>(
      "PUT",
      BACKEND_ITEM_PATH,
      this.backendPath(params),
      {},
      params.body,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `POST .../backends/{backendId}/reconnect` — notifies the proxy to reconnect. */
  async backendReconnect(
    params: BackendReconnectParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestVoid(
      "POST",
      BACKEND_RECONNECT_PATH,
      this.backendPath(params),
      {},
      params.body,
      options
    );
  }

  private servicePath(params: ServicePathParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private backendPath(params: BackendPathParams): Record<string, string> {
    return { ...this.servicePath(params), backendId: params.backendId };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const result = await this.requestWithEtag<T>(
      method,
      template,
      pathParams,
      query,
      body,
      options,
      extraHeaders
    );
    return result.value;
  }

  private async requestWithEtag<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<HeaderAwareResult<T>> {
    const response = await this.send(
      method,
      template,
      pathParams,
      query,
      body,
      options,
      extraHeaders
    );
    const text = await response.text();
    return { value: parseBody(text, true) as T, etag: response.headers.get("ETag") };
  }

  private async requestVoid(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<string | null> {
    const response = await this.send(
      method,
      template,
      pathParams,
      query,
      body,
      options,
      extraHeaders
    );
    await response.text();
    return response.headers.get("ETag");
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string>
  ): Promise<Response> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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
