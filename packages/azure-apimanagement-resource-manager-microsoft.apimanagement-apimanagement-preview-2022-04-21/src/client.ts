/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend API
 * (`Microsoft.ApiManagement` 2022-04-01-preview).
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

/** Credentials and resource scope for every request. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Credentials plus the backend identifier. */
export interface BackendParams extends ScopeParams {
  backendId: string;
}

/** Paging and filtering accepted by `Backend_ListByService`. */
export interface ListBackendsParams extends ScopeParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Parameters accepted by {@link OrchidClient.listBackends}. */
export interface ListBackendsQuery extends RequestOptions {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Client certificate credentials used by a backend. */
export interface BackendCredentials {
  readonly certificate?: readonly string[];
  readonly query?: Record<string, string | null>;
  readonly header?: Record<string, string | null>;
  readonly authorization?: { scheme?: string; parameter?: string };
}

/** Properties shared by create and update payloads. */
export interface BackendProperties {
  readonly url: string;
  readonly protocol: string;
  readonly description?: string;
  readonly title?: string;
  readonly resourceId?: string;
  readonly credentials?: BackendCredentials;
  readonly proxy?: { url?: string; username?: string; password?: string };
  readonly tls?: { validateCertificateChain?: boolean; validateCertificateName?: boolean };
}

/** Body of `Backend_CreateOrUpdate` (`BackendContract`). */
export interface BackendContract {
  readonly properties: BackendProperties;
}

/** Body of `Backend_Update` (`BackendUpdateParameters`). */
export interface BackendUpdateParameters {
  readonly properties?: Partial<BackendProperties>;
}

/** Body of `Backend_Reconnect` (`BackendReconnectContract`). */
export interface BackendReconnectContract {
  readonly properties?: { readonly after?: string };
}

/** Representation of a backend returned by the service. */
export interface Backend {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly url?: string;
    readonly protocol?: string;
    readonly description?: string;
    readonly title?: string;
    readonly resourceId?: string;
  };
}

/** Paged collection of backends (`BackendCollection`). */
export interface BackendCollection {
  readonly value?: readonly Backend[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** `api-version` query parameter (default `2022-04-01-preview`). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return encodeURIComponent(value);
}

function scopePath(params: ScopeParams): string {
  return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
    params.resourceGroupName,
    "resourceGroupName"
  )}/providers/Microsoft.ApiManagement/service/${segment(params.serviceName, "serviceName")}/backends`;
}

/**
 * Typed client for the Azure API Management Backend API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const backends = await client.listBackends({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /backends` (`Backend_ListByService`) — lists backends of a service. */
  async listBackends(
    params: ListBackendsParams,
    query: ListBackendsQuery = {}
  ): Promise<BackendCollection> {
    return this.request<BackendCollection>(
      "GET",
      scopePath(params),
      {
        $filter: query.$filter,
        $top: query.$top,
        $skip: query.$skip,
      },
      query
    );
  }

  /** `HEAD /backends/{backendId}` (`Backend_GetEntityTag`) — returns the ETag. */
  async getBackendEntityTag(
    params: BackendParams,
    options: RequestOptions = {}
  ): Promise<string | null> {
    const response = await this.send("HEAD", this.itemPath(params), {}, undefined, options);
    return response.headers.get("ETag");
  }

  /** `GET /backends/{backendId}` (`Backend_Get`) — reads one backend. */
  async getBackend(params: BackendParams, options: RequestOptions = {}): Promise<Backend> {
    return this.request<Backend>("GET", this.itemPath(params), {}, options);
  }

  /** `PUT /backends/{backendId}` (`Backend_CreateOrUpdate`) — creates or replaces a backend. */
  async createOrUpdateBackend(
    params: BackendParams,
    body: BackendContract,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<Backend> {
    return this.request<Backend>("PUT", this.itemPath(params), {}, options, body, options.ifMatch);
  }

  /** `PATCH /backends/{backendId}` (`Backend_Update`) — updates an existing backend. */
  async updateBackend(
    params: BackendParams,
    body: BackendUpdateParameters,
    options: RequestOptions & { ifMatch: string }
  ): Promise<Backend> {
    return this.request<Backend>("PATCH", this.itemPath(params), {}, options, body, options.ifMatch);
  }

  /** `DELETE /backends/{backendId}` (`Backend_Delete`) — deletes a backend. */
  async deleteBackend(
    params: BackendParams,
    options: RequestOptions & { ifMatch: string }
  ): Promise<void> {
    await this.send("DELETE", this.itemPath(params), {}, undefined, options, options.ifMatch);
  }

  /** `POST /backends/{backendId}/reconnect` (`Backend_Reconnect`) — reconnects the gateway. */
  async reconnectBackend(
    params: BackendParams,
    body?: BackendReconnectContract,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("POST", `${this.itemPath(params)}/reconnect`, {}, body, options);
  }

  private itemPath(params: BackendParams): string {
    return `${scopePath(params)}/${segment(params.backendId, "backendId")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    ifMatch?: string
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options, ifMatch);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    ifMatch?: string
  ): Promise<Response> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });

        if (response.ok || (response.status >= 300 && response.status < 400)) {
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
