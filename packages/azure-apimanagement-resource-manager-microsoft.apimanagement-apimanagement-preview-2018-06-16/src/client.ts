/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-16`).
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

/** A backend entity managed by API Management. */
export interface BackendContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: BackendProperties;
}

/** Editable properties of a backend entity. */
export interface BackendProperties {
  readonly title?: string;
  readonly description?: string;
  readonly resourceId?: string;
  readonly url?: string;
  readonly protocol?: string;
  readonly credentials?: Record<string, readonly string[]>;
  readonly proxy?: BackendProxyContract;
  readonly tls?: BackendTlsProperties;
}

/** Proxy configuration for a backend. */
export interface BackendProxyContract {
  readonly url?: string;
  readonly username?: string;
  readonly password?: string;
}

/** TLS validation flags for a backend. */
export interface BackendTlsProperties {
  readonly validateCertificateChain?: boolean;
  readonly validateCertificateName?: boolean;
}

/** Paged collection of backend entities. */
export interface BackendCollection {
  readonly value: readonly BackendContract[];
  readonly nextLink?: string;
}

/** Patch payload for an existing backend. */
export interface BackendUpdateParameters {
  readonly properties?: BackendProperties;
}

/** Reconnect payload. */
export interface BackendReconnectContract {
  readonly properties?: { readonly after?: string };
}

/** Parameters shared by every backend operation. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

/** Scope plus the target backend identifier. */
export interface BackendScope extends ServiceScope {
  backendId: string;
  ifMatch?: string;
}

/** OData-style list options for `Backend_ListByService`. */
export interface ListBackendsParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

function segment(value: string): string {
  return encodeURIComponent(value);
}

function backendPath(scope: BackendScope): string {
  return `${servicePath(scope)}/backends/${segment(scope.backendId)}`;
}

function servicePath(scope: ServiceScope): string {
  return (
    `/subscriptions/${segment(scope.subscriptionId)}` +
    `/resourceGroups/${segment(scope.resourceGroupName)}` +
    `/providers/Microsoft.ApiManagement/service/${segment(scope.serviceName)}`
  );
}

/**
 * Typed client for the Azure API Management Backend API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const backends = await client.listBackends({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** `Backend_ListByService` — lists backends in the service instance. */
  async listBackends(params: ListBackendsParams, options: RequestOptions = {}): Promise<BackendCollection> {
    return this.request<BackendCollection>("GET", servicePath(params) + "/backends", {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      "api-version": params.apiVersion ?? this.apiVersion,
    }, options);
  }

  /** `Backend_GetEntityTag` — returns the ETag of a backend. */
  async getBackendEntityTag(scope: BackendScope, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.requestRaw("HEAD", backendPath(scope), {
      "api-version": scope.apiVersion ?? this.apiVersion,
    }, options);
    return response.headers.get("ETag");
  }

  /** `Backend_Get` — gets a backend by identifier. */
  async getBackend(scope: BackendScope, options: RequestOptions = {}): Promise<BackendContract> {
    return this.request<BackendContract>("GET", backendPath(scope), {
      "api-version": scope.apiVersion ?? this.apiVersion,
    }, options);
  }

  /** `Backend_CreateOrUpdate` — creates or updates a backend. */
  async createOrUpdateBackend(
    scope: BackendScope,
    body: BackendContract,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>(
      "PUT",
      backendPath(scope),
      { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
      body,
      scope.ifMatch ? { "If-Match": scope.ifMatch } : {}
    );
  }

  /** `Backend_Update` — patches an existing backend. */
  async updateBackend(
    scope: BackendScope,
    body: BackendUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestRaw(
      "PATCH",
      backendPath(scope),
      { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
      body,
      scope.ifMatch ? { "If-Match": scope.ifMatch } : {}
    );
  }

  /** `Backend_Delete` — deletes a backend. */
  async deleteBackend(scope: BackendScope, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw(
      "DELETE",
      backendPath(scope),
      { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
      undefined,
      scope.ifMatch ? { "If-Match": scope.ifMatch } : {}
    );
  }

  /** `Backend_Reconnect` — asks the proxy to reconnect to the backend. */
  async reconnectBackend(
    scope: BackendScope,
    body?: BackendReconnectContract,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestRaw(
      "POST",
      `${backendPath(scope)}/reconnect`,
      { "api-version": scope.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.requestRaw(method, path, query, options, body, extraHeaders);
    const parsed = parseBody(response.text, true);
    return parsed as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return { status: response.status, headers: response.headers, text };
        }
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

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly text: string;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
