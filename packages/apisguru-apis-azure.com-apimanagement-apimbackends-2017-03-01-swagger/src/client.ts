/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backends API
 * (`apisguru-apis-azure.com-apimanagement-apimbackends-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BACKENDS_PATH = "/backends";
const BACKEND_PATH = "/backends/{backendid}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKENDS_PATH, operationId: "Backend_List" },
  { method: "DELETE", path: BACKEND_PATH, operationId: "Backend_Delete" },
  { method: "GET", path: BACKEND_PATH, operationId: "Backend_Get" },
  { method: "PATCH", path: BACKEND_PATH, operationId: "Backend_Update" },
  { method: "PUT", path: BACKEND_PATH, operationId: "Backend_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Envelope shared by Api Management entities. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Authorization header information for a backend. */
export interface BackendAuthorizationHeaderCredentials {
  readonly scheme: string;
  readonly parameter: string;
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
  readonly clientCertificateThumbprint: string;
  readonly managementEndpoints: readonly string[];
  readonly maxPartitionResolutionRetries?: number;
  readonly partitionResolutionRequestTimeout?: string;
  readonly serverCertificateThumbprints?: readonly string[];
  readonly serverX509Names?: readonly X509CertificateName[];
}

/** Properties specific to the backend type. */
export interface BackendProperties {
  readonly serviceFabricCluster?: BackendServiceFabricClusterProperties;
}

/** Details of the web proxy server used when calling the backend. */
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

/** Backend communication protocol. */
export type BackendProtocol = "http" | "soap";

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
export interface BackendContract extends BackendContractProperties, Resource {}

/** Parameters supplied to the update backend operation. */
export interface BackendUpdateParameters extends BackendBaseParameters {
  readonly protocol?: BackendProtocol;
  readonly url?: string;
}

/** Paged backend list representation. */
export interface BackendCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly BackendContract[];
}

/** Property level error contract. */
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

/** Parameters of the backend list operation. */
export interface BackendsListParams {
  /** OData filter, e.g. `id eq 'my-backend'`. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters addressing a single backend. */
export interface BackendIdParams {
  /** Identifier of the backend entity, unique in the service instance. */
  readonly backendid: string;
}

/** Parameters of the backend read/delete operations. */
export interface BackendDeleteParams extends BackendIdParams {
  /** Entity state (Etag) version, `*` applies the operation unconditionally. */
  readonly ifMatch: string;
}

/** Parameters of the backend update operation. */
export interface BackendUpdateParams extends BackendDeleteParams {
  readonly body: BackendUpdateParameters;
}

/** Parameters of the backend create/update operation. */
export interface BackendCreateOrUpdateParams extends BackendIdParams {
  readonly body: BackendContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API Management subscription key sent in the `Authorization` header. */
  apiKey?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2017-03-01";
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
 * Typed client for the Azure API Management Backends API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: key });
 * const page = await client.backendsList({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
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

  /** `GET /backends` — lists the backends of the service instance. */
  async backendsList(
    params: BackendsListParams = {},
    options: RequestOptions = {}
  ): Promise<BackendCollection> {
    return this.request<BackendCollection>(
      "GET",
      BACKENDS_PATH,
      {},
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `GET /backends/{backendid}` — reads one backend. */
  async backendGet(
    params: BackendIdParams,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>(
      "GET",
      BACKEND_PATH,
      { backendid: params.backendid },
      {},
      undefined,
      options
    );
  }

  /** `DELETE /backends/{backendid}` — deletes a backend. */
  async backendDelete(params: BackendDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      BACKEND_PATH,
      { backendid: params.backendid },
      {},
      undefined,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH /backends/{backendid}` — updates an existing backend. */
  async backendUpdate(params: BackendUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      BACKEND_PATH,
      { backendid: params.backendid },
      {},
      params.body,
      options,
      { "If-Match": params.ifMatch, "Content-Type": "application/json" }
    );
  }

  /** `PUT /backends/{backendid}` — creates or updates a backend. */
  async backendCreateOrUpdate(
    params: BackendCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>(
      "PUT",
      BACKEND_PATH,
      { backendid: params.backendid },
      {},
      params.body,
      options,
      { "Content-Type": "application/json" }
    );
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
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
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
