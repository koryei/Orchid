/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-21`).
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

const BACKENDS = `${SERVICE_BASE}/backends`;

const BACKEND_BY_ID = `${BACKENDS}/{backendId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BACKENDS, operationId: "Backend_ListByService" },
  { method: "HEAD", path: BACKEND_BY_ID, operationId: "Backend_GetEntityTag" },
  { method: "GET", path: BACKEND_BY_ID, operationId: "Backend_Get" },
  { method: "PUT", path: BACKEND_BY_ID, operationId: "Backend_CreateOrUpdate" },
  { method: "PATCH", path: BACKEND_BY_ID, operationId: "Backend_Update" },
  { method: "DELETE", path: BACKEND_BY_ID, operationId: "Backend_Delete" },
  { method: "POST", path: `${BACKEND_BY_ID}/reconnect`, operationId: "Backend_Reconnect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Backend credentials contract. */
export interface BackendCredentialsContract {
  readonly authorization?: {
    readonly parameter?: string;
    readonly scheme?: string;
  };
  readonly certificate?: readonly string[];
  readonly header?: Record<string, readonly string[]>;
  readonly query?: Record<string, readonly string[]>;
}

/** Backend proxy contract. */
export interface BackendProxyContract {
  readonly password?: string;
  readonly url: string;
  readonly username?: string;
}

/** Backend TLS properties. */
export interface BackendTlsProperties {
  readonly validateCertificateChain?: boolean;
  readonly validateCertificateName?: boolean;
}

/** Backend details. */
export interface BackendContract {
  readonly description?: string;
  readonly credentials?: BackendCredentialsContract;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: BackendProperties;
  readonly protocol?: "http" | "soap";
  readonly proxy?: BackendProxyContract;
  readonly resourceId?: string;
  readonly title?: string;
  readonly tls?: BackendTlsProperties;
  readonly type?: string;
  readonly url: string;
}

/** Backend properties contract. */
export interface BackendProperties {
  readonly serviceFabricCluster?: {
    readonly clientCertificateId?: string;
    readonly clientCertificatethumbprint?: string;
    readonly managementEndpoints: readonly string[];
    readonly maxPartitionResolutionRetries?: number;
    readonly serverCertificateThumbprints?: readonly string[];
    readonly serverX509Names?: readonly {
      readonly issuerCertificateThumbprint?: string;
      readonly name?: string;
    }[];
  };
}

/** Parameters supplied to the CreateOrUpdate backend operation. */
export type BackendContractUpdate = BackendContract;

/** Parameters supplied to the Update backend operation. */
export interface BackendUpdateParameters {
  readonly credentials?: BackendCredentialsContract;
  readonly description?: string;
  readonly properties?: BackendProperties;
  readonly protocol?: "http" | "soap";
  readonly proxy?: BackendProxyContract;
  readonly title?: string;
  readonly tls?: BackendTlsProperties;
  readonly url?: string;
}

/** Reconnect request parameters. */
export interface BackendReconnectContract {
  readonly after?: string;
}

/** Paged list of backends. */
export interface BackendCollection {
  readonly nextLink?: string;
  readonly value?: readonly BackendContract[];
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

/** Parameters for the backend listing. */
export interface BackendListParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters for the single-backend routes. */
export interface BackendParams extends ServiceParams {
  readonly backendId: string;
}

/** Parameters for the conditional backend routes. */
export interface BackendIfMatchParams extends BackendParams {
  readonly ifMatch: string;
}

/** Parameters for the optional-`If-Match` backend routes. */
export interface BackendIfMatchOptionalParams extends BackendParams {
  readonly ifMatch?: string;
}

/** Response wrapper that also exposes the `ETag` header. */
export interface EntityTagResult {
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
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
 * Typed client for the Azure API Management Backend service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const backends = await client.backendListByService({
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

  /** `GET .../backends` — lists a collection of backends in the service instance. */
  async backendListByService(
    params: BackendListParams,
    options: RequestOptions = {}
  ): Promise<BackendCollection> {
    return this.request<BackendCollection>(
      "GET",
      BACKENDS,
      servicePathParams(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `HEAD .../backends/{backendId}` — gets the entity state (Etag) of a backend. */
  async backendGetEntityTag(
    params: BackendParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", BACKEND_BY_ID, backendPathParams(params), {}, options, undefined);
    return { etag: response.headers.get("ETag") };
  }

  /** `GET .../backends/{backendId}` — gets the details of a backend. */
  async backendGet(params: BackendParams, options: RequestOptions = {}): Promise<BackendContract> {
    return this.request<BackendContract>("GET", BACKEND_BY_ID, backendPathParams(params), {}, options);
  }

  /** `PUT .../backends/{backendId}` — creates or updates a backend. */
  async backendCreateOrUpdate(
    params: BackendIfMatchOptionalParams,
    body: BackendContractUpdate,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>(
      "PUT",
      BACKEND_BY_ID,
      backendPathParams(params),
      {},
      options,
      body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../backends/{backendId}` — updates an existing backend. */
  async backendUpdate(
    params: BackendIfMatchParams,
    body: BackendUpdateParameters,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    return this.request<BackendContract>(
      "PATCH",
      BACKEND_BY_ID,
      backendPathParams(params),
      {},
      options,
      body,
      { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE .../backends/{backendId}` — deletes the specified backend. */
  async backendDelete(params: BackendIfMatchParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", BACKEND_BY_ID, backendPathParams(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `POST .../backends/{backendId}/reconnect` — notifies the proxy to reconnect. */
  async backendReconnect(
    params: BackendParams,
    body?: BackendReconnectContract,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "POST",
      `${BACKEND_BY_ID}/reconnect`,
      backendPathParams(params),
      {},
      options,
      body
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
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, options, body, extraHeaders);
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body: unknown,
    extraHeaders: Record<string, string> = {}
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
        const text = await response.text();
        const parsed = parseBody(text, false, response.status);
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function backendPathParams(params: BackendParams): Record<string, PathValue> {
  return { ...servicePathParams(params), backendId: params.backendId };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
