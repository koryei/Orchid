/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-23`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BACKENDS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKENDS_PATH, operationId: "Backend_ListByService" },
  { method: "HEAD", path: BACKEND_PATH, operationId: "Backend_GetEntityTag" },
  { method: "GET", path: BACKEND_PATH, operationId: "Backend_Get" },
  { method: "PUT", path: BACKEND_PATH, operationId: "Backend_CreateOrUpdate" },
  { method: "PATCH", path: BACKEND_PATH, operationId: "Backend_Update" },
  { method: "DELETE", path: BACKEND_PATH, operationId: "Backend_Delete" },
  { method: "POST", path: `${BACKEND_PATH}/reconnect`, operationId: "Backend_Reconnect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Credentials and transport options shared by every operation. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single backend entity. */
export interface BackendParams extends ServiceParams {
  readonly backendId: string;
}

/** Parameters of `Backend_ListByService`. */
export interface ListBackendsParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of `Backend_CreateOrUpdate`. */
export interface CreateBackendParams extends BackendParams {
  readonly body: BackendContract;
  readonly ifMatch?: string;
}

/** Parameters of `Backend_Update`. */
export interface UpdateBackendParams extends BackendParams {
  readonly body: BackendUpdateParameters;
  readonly ifMatch: string;
}

/** Parameters of `Backend_Delete`. */
export interface DeleteBackendParams extends BackendParams {
  readonly ifMatch: string;
}

/** Parameters of `Backend_Reconnect`. */
export interface ReconnectBackendParams extends BackendParams {
  readonly body?: BackendReconnectContract;
}

/** Backend credentials block. */
export interface BackendCredentialsContract {
  readonly certificate?: readonly string[];
  readonly query?: Readonly<Record<string, readonly string[]>>;
  readonly header?: Readonly<Record<string, readonly string[]>>;
}

/** Backend proxy configuration. */
export interface BackendProxyContract {
  readonly url?: string;
  readonly username?: string;
  readonly password?: string;
}

/** Backend TLS settings. */
export interface BackendTlsProperties {
  readonly validateCertificateChain?: boolean;
  readonly validateCertificateName?: boolean;
}

/** Properties of a backend entity. */
export interface BackendProperties {
  readonly title?: string;
  readonly description?: string;
  readonly resourceId?: string;
  readonly url?: string;
  readonly protocol?: string;
  readonly credentials?: BackendCredentialsContract;
  readonly proxy?: BackendProxyContract;
  readonly tls?: BackendTlsProperties;
}

/** Backend entity returned by the service. */
export interface BackendContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: BackendProperties;
}

/** Paged collection of backends. */
export interface BackendCollection {
  readonly value?: readonly BackendContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Mutable fields of an update request. */
export interface BackendUpdateParameters {
  readonly properties?: BackendProperties;
}

/** Reconnect request payload. */
export interface BackendReconnectContract {
  readonly properties?: { readonly after?: string };
}

/** Azure error payload. */
export interface AzureErrorResponse {
  readonly error?: { readonly code?: string; readonly message?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to the OpenAPI server. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization`. */
  token?: string;
  /** API version query parameter (default `2022-09-01-preview`). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (value.length === 0 || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(key, value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function serviceParams(params: ServiceParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function backendParams(params: BackendParams): Record<string, string> {
  return { ...serviceParams(params), backendId: params.backendId };
}

interface SendInit {
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string | undefined>>;
}

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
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
 * Typed client for the Azure API Management Backend API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const backends = await client.listBackends({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /backends` — lists the backends of a service instance. */
  async listBackends(params: ListBackendsParams, options: RequestOptions = {}): Promise<BackendCollection> {
    const path = fillPath(BACKENDS_PATH, serviceParams(params));
    const query: Record<string, QueryValue> = {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
    };
    return (await this.send("GET", path, query, {}, options)).body as BackendCollection;
  }

  /** `HEAD /backends/{backendId}` — returns the entity ETag, or null when absent. */
  async getBackendEntityTag(params: BackendParams, options: RequestOptions = {}): Promise<string | null> {
    const path = fillPath(BACKEND_PATH, backendParams(params));
    const response = await this.send("HEAD", path, {}, {}, options);
    return response.headers.get("ETag");
  }

  /** `GET /backends/{backendId}` — fetches one backend. */
  async getBackend(params: BackendParams, options: RequestOptions = {}): Promise<BackendContract> {
    const path = fillPath(BACKEND_PATH, backendParams(params));
    return (await this.send("GET", path, {}, {}, options)).body as BackendContract;
  }

  /** `PUT /backends/{backendId}` — creates or replaces a backend. */
  async createOrUpdateBackend(
    params: CreateBackendParams,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    const path = fillPath(BACKEND_PATH, backendParams(params));
    const headers = { "If-Match": params.ifMatch, "Content-Type": "application/json" };
    return (await this.send("PUT", path, {}, { body: params.body, headers }, options)).body as BackendContract;
  }

  /** `PATCH /backends/{backendId}` — updates an existing backend. */
  async updateBackend(params: UpdateBackendParams, options: RequestOptions = {}): Promise<BackendContract> {
    const path = fillPath(BACKEND_PATH, backendParams(params));
    const headers = { "If-Match": params.ifMatch, "Content-Type": "application/json" };
    return (await this.send("PATCH", path, {}, { body: params.body, headers }, options)).body as BackendContract;
  }

  /** `DELETE /backends/{backendId}` — deletes a backend. */
  async deleteBackend(params: DeleteBackendParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(BACKEND_PATH, backendParams(params));
    await this.send("DELETE", path, {}, { headers: { "If-Match": params.ifMatch } }, options);
  }

  /** `POST /backends/{backendId}/reconnect` — asks the gateway to reconnect. */
  async reconnectBackend(params: ReconnectBackendParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(`${BACKEND_PATH}/reconnect`, backendParams(params));
    const init: SendInit =
      params.body === undefined
        ? {}
        : { body: params.body, headers: { "Content-Type": "application/json" } };
    await this.send("POST", path, {}, init, options);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    init: SendInit,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          requestInit.body = JSON.stringify(init.body);
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const body = method === "HEAD" ? undefined : parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const azureError = body as AzureErrorResponse | undefined;
        const detail = azureError?.error?.message ? `: ${azureError.error.message}` : "";
        throw new ApiError(`HTTP ${response.status}${detail} for ${method} ${path}`, response.status, body);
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
