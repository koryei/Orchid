/**
 * Zero-dependency TypeScript SDK for the Azure API Management Backend API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-25`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BASE, operationId: "Backend_ListByService" },
  { method: "HEAD", path: `${BASE}/{backendId}`, operationId: "Backend_GetEntityTag" },
  { method: "GET", path: `${BASE}/{backendId}`, operationId: "Backend_Get" },
  { method: "PUT", path: `${BASE}/{backendId}`, operationId: "Backend_CreateOrUpdate" },
  { method: "PATCH", path: `${BASE}/{backendId}`, operationId: "Backend_Update" },
  { method: "DELETE", path: `${BASE}/{backendId}`, operationId: "Backend_Delete" },
  { method: "POST", path: `${BASE}/{backendId}/reconnect`, operationId: "Backend_Reconnect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A backend entity as returned by the service. */
export interface BackendContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged collection of backends. */
export interface BackendCollection {
  readonly value?: readonly BackendContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Create/update payload for a backend. */
export interface BackendContractInput {
  readonly properties?: Record<string, unknown>;
}

/** Update payload for a backend. */
export interface BackendUpdateParameters {
  readonly properties?: Record<string, unknown>;
}

/** Reconnect payload for a backend. */
export interface BackendReconnectContract {
  readonly properties?: { readonly after?: string };
}

/** Path parameters shared by every backend operation. */
export interface BackendPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  backendId: string;
}

/** Service-wide path parameters (no backend id). */
export interface ServicePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Query parameters of `Backend_ListByService`. */
export interface ListBackendsQuery {
  $filter?: string;
  $top?: number;
  $skip?: number;
  "api-version"?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${label}`);
  }
  if (value.includes("/") || value.includes("..") || value.includes("\\")) {
    throw new Error(`Invalid path parameter ${label}: ${value}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure API Management Backend API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const backends = await client.backendListByService({ subscriptionId, resourceGroupName, serviceName });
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

  private collectionPath(p: ServicePathParams): string {
    return `/subscriptions/${segment(p.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      p.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.ApiManagement/service/${segment(p.serviceName, "serviceName")}/backends`;
  }

  private itemPath(p: BackendPathParams): string {
    return `${this.collectionPath(p)}/${segment(p.backendId, "backendId")}`;
  }

  /** `GET /backends` — lists a collection of backends in the service instance. */
  async backendListByService(
    params: ServicePathParams & ListBackendsQuery,
    options: RequestOptions = {}
  ): Promise<BackendCollection> {
    const { subscriptionId, resourceGroupName, serviceName, ...query } = params;
    return this.request<BackendCollection>(
      "GET",
      this.collectionPath({ subscriptionId, resourceGroupName, serviceName }),
      { ...query, "api-version": query["api-version"] ?? this.apiVersion },
      options
    );
  }

  /** `HEAD /backends/{backendId}` — gets the entity state (Etag) version of the backend. */
  async backendGetEntityTag(params: BackendPathParams, options: RequestOptions = {}): Promise<Response> {
    return this.requestRaw("HEAD", this.itemPath(params), { "api-version": this.apiVersion }, undefined, options);
  }

  /** `GET /backends/{backendId}` — gets the details of the backend. */
  async backendGet(params: BackendPathParams, options: RequestOptions = {}): Promise<BackendContract> {
    return this.request<BackendContract>("GET", this.itemPath(params), { "api-version": this.apiVersion }, options);
  }

  /** `PUT /backends/{backendId}` — creates or updates a backend. */
  async backendCreateOrUpdate(
    params: BackendPathParams,
    body: BackendContractInput,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<BackendContract> {
    const headers: Record<string, string> = {};
    if (options.ifMatch) {
      headers["If-Match"] = options.ifMatch;
    }
    return this.request<BackendContract>(
      "PUT",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      options,
      body,
      headers
    );
  }

  /** `PATCH /backends/{backendId}` — updates an existing backend. */
  async backendUpdate(
    params: BackendPathParams,
    body: BackendUpdateParameters,
    options: RequestOptions & { ifMatch: string }
  ): Promise<BackendContract> {
    return this.request<BackendContract>(
      "PATCH",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      options,
      body,
      { "If-Match": options.ifMatch }
    );
  }

  /** `DELETE /backends/{backendId}` — deletes the specified backend. */
  async backendDelete(
    params: BackendPathParams,
    options: RequestOptions & { ifMatch: string }
  ): Promise<void> {
    await this.requestRaw(
      "DELETE",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options,
      { "If-Match": options.ifMatch }
    );
  }

  /** `POST /backends/{backendId}/reconnect` — notifies the gateway to reconnect. */
  async backendReconnect(
    params: BackendPathParams,
    body?: BackendReconnectContract,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.requestRaw(
      "POST",
      `${this.itemPath(params)}/reconnect`,
      { "api-version": this.apiVersion },
      body,
      options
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
    const response = await this.requestRaw(method, path, query, body, options, extraHeaders);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<Response> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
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
