/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend REST API
 * (`apisguru-apis-azure.com-apimanagement-apimbackends-2018-01-01-swagger`).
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

const BACKEND_PATH = `${SERVICE_PREFIX}/backends/{backendid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SERVICE_PREFIX}/backends`, operationId: "Backend_ListByService" },
  { method: "DELETE", path: BACKEND_PATH, operationId: "Backend_Delete" },
  { method: "GET", path: BACKEND_PATH, operationId: "Backend_Get" },
  { method: "HEAD", path: BACKEND_PATH, operationId: "Backend_GetEntityTag" },
  { method: "PATCH", path: BACKEND_PATH, operationId: "Backend_Update" },
  { method: "PUT", path: BACKEND_PATH, operationId: "Backend_CreateOrUpdate" },
  { method: "POST", path: `${BACKEND_PATH}/reconnect`, operationId: "Backend_Reconnect" },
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

/** Properties of a server X509 certificate name. */
export interface X509CertificateName {
  readonly issuerCertificateThumbprint?: string;
  readonly name?: string;
}

/** Properties of the Service Fabric type backend. */
export interface BackendServiceFabricClusterProperties {
  readonly clientCertificatethumbprint: string;
  readonly managementEndpoints: readonly string[];
  readonly maxPartitionResolutionRetries?: number;
  readonly serverCertificateThumbprints?: readonly string[];
  readonly serverX509Names?: readonly X509CertificateName[];
}

/** Properties specific to the backend type. */
export interface BackendProperties {
  readonly serviceFabricCluster?: BackendServiceFabricClusterProperties;
}

/** Details of the backend WebProxy server. */
export interface BackendProxyContract {
  readonly url: string;
  readonly username?: string;
  readonly password?: string;
}

/** Properties controlling TLS certificate validation. */
export interface BackendTlsProperties {
  readonly validateCertificateChain?: boolean;
  readonly validateCertificateName?: boolean;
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

/** Parameters supplied to the create backend operation. */
export interface BackendContractProperties extends BackendBaseParameters {
  readonly protocol: BackendProtocol;
  readonly url: string;
}

/** Backend details. */
export interface BackendContract extends Resource {
  readonly properties?: BackendContractProperties;
}

/** Paged backend list representation. */
export interface BackendCollection {
  readonly nextLink?: string;
  readonly value?: readonly BackendContract[];
}

/** Parameters supplied to the update backend operation. */
export interface BackendUpdateParameterProperties extends BackendBaseParameters {
  readonly protocol?: BackendProtocol;
  readonly url?: string;
}

/** Backend update parameters. */
export interface BackendUpdateParameters {
  readonly properties?: BackendUpdateParameterProperties;
}

/** Properties controlling reconnect requests. */
export interface BackendReconnectProperties {
  readonly after?: string;
}

/** Reconnect request parameters. */
export interface BackendReconnectContract extends Resource {
  readonly properties?: BackendReconnectProperties;
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response contract. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Entity state returned by the HEAD operation. */
export interface EntityState {
  readonly etag: string | null;
}

/** Api Management service coordinates shared by every operation. */
export interface ServicePathParams {
  /** Subscription id; falls back to the client-level `subscriptionId` when omitted. */
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of the operations bound to a single backend. */
export interface BackendPathParams extends ServicePathParams {
  backendid: string;
}

/** Parameters of the backend list operation. */
export interface BackendListParams extends ServicePathParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of the operations requiring an `If-Match` entity state. */
export interface BackendConditionalParams extends BackendPathParams {
  ifMatch: string;
}

/** Parameters of the backend update operation. */
export interface BackendUpdateParams extends BackendConditionalParams {
  body: BackendUpdateParameters;
}

/** Parameters of the backend create-or-update operation. */
export interface BackendCreateParams extends BackendPathParams {
  body: BackendContract;
  ifMatch?: string;
}

/** Parameters of the backend reconnect operation. */
export interface BackendReconnectParams extends BackendPathParams {
  body?: BackendReconnectContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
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
  readonly ok: boolean;
  readonly etag: string | null;
  readonly text: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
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
    return this.requestJson<BackendCollection>(
      "GET",
      `${SERVICE_PREFIX}/backends`,
      this.servicePath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      options
    );
  }

  /** `GET .../backends/{backendid}` — gets the details of one backend. */
  async backendGet(
    params: BackendPathParams,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    return this.requestJson<BackendContract>(
      "GET",
      BACKEND_PATH,
      this.backendPath(params),
      {},
      undefined,
      options
    );
  }

  /** `HEAD .../backends/{backendid}` — gets the entity state (Etag) version. */
  async backendGetEntityTag(
    params: BackendPathParams,
    options: RequestOptions = {}
  ): Promise<EntityState> {
    const response = await this.send(
      "HEAD",
      BACKEND_PATH,
      this.backendPath(params),
      {},
      undefined,
      options
    );
    return { etag: response.etag };
  }

  /** `DELETE .../backends/{backendid}` — deletes the specified backend. */
  async backendDelete(params: BackendConditionalParams, options: RequestOptions = {}): Promise<void> {
    await this.send(
      "DELETE",
      BACKEND_PATH,
      this.backendPath(params),
      {},
      undefined,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../backends/{backendid}` — updates an existing backend. */
  async backendUpdate(params: BackendUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.send(
      "PATCH",
      BACKEND_PATH,
      this.backendPath(params),
      {},
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../backends/{backendid}` — creates or updates a backend. */
  async backendCreateOrUpdate(
    params: BackendCreateParams,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.requestJson<BackendContract>(
      "PUT",
      BACKEND_PATH,
      this.backendPath(params),
      {},
      params.body,
      options,
      headers
    );
  }

  /** `POST .../backends/{backendid}/reconnect` — notifies the proxy to reconnect. */
  async backendReconnect(
    params: BackendReconnectParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "POST",
      `${BACKEND_PATH}/reconnect`,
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
    return { ...this.servicePath(params), backendid: params.backendid };
  }

  private async requestJson<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.send(
      method,
      template,
      pathParams,
      query,
      body,
      options,
      extraHeaders
    );
    return parseBody(response.text, true) as T;
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResponse> {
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
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const snapshot: RawResponse = {
          status: response.status,
          ok: response.ok,
          etag: response.headers.get("ETag"),
          text,
        };
        if (snapshot.ok) {
          return snapshot;
        }
        if (RETRYABLE_STATUS.has(snapshot.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${snapshot.status} for ${method} ${path}`,
          snapshot.status,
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(retryAfter: string | null, attempt: number): number {
    const seconds = Number(retryAfter ?? "0");
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
