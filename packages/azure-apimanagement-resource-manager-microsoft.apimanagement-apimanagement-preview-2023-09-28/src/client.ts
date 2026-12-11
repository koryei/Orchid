/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * Backend API (workspace scope, api-version 2023-09-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces/{workspaceId}/backends";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BASE_PATH, operationId: "WorkspaceBackend_ListByWorkspace" },
  { method: "HEAD", path: `${BASE_PATH}/{backendId}`, operationId: "WorkspaceBackend_GetEntityTag" },
  { method: "GET", path: `${BASE_PATH}/{backendId}`, operationId: "WorkspaceBackend_Get" },
  { method: "PUT", path: `${BASE_PATH}/{backendId}`, operationId: "WorkspaceBackend_CreateOrUpdate" },
  { method: "PATCH", path: `${BASE_PATH}/{backendId}`, operationId: "WorkspaceBackend_Update" },
  { method: "DELETE", path: `${BASE_PATH}/{backendId}`, operationId: "WorkspaceBackend_Delete" },
];

/** The api-version the preview service expects. */
export const API_VERSION = "2023-09-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource identifiers shared by every operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  workspaceId: string;
}

/** Backend property bag as returned by the service. */
export interface BackendContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: BackendProperties;
}

/** Writable properties of a backend entity. */
export interface BackendProperties {
  readonly title?: string;
  readonly description?: string;
  readonly url?: string;
  readonly protocol?: string;
  readonly credentials?: Record<string, unknown>;
  readonly properties?: Record<string, unknown>;
  readonly tls?: Record<string, unknown>;
  readonly proxy?: Record<string, unknown>;
  readonly resourceId?: string;
  readonly type?: string;
}

/** A paged collection of backend entities. */
export interface BackendCollection {
  readonly value?: readonly BackendContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Parameters for the paged list operation. */
export interface ListParams extends ScopeParams {
  /** OData filter, e.g. `name eq 'myBackend'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters addressing a single backend. */
export interface BackendParams extends ScopeParams {
  backendId: string;
  /** Sent as `If-Match`: optional for PUT, required for PATCH and DELETE. */
  ifMatch?: string;
}

/** Error envelope returned by the Azure resource manager. */
export interface ErrorResponse {
  readonly error?: { readonly code?: string; readonly message?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Credential headers sent with every request, e.g. `Authorization`. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`Missing required parameter: ${name}`);
  }
  if (/[/\\]|\.\./.test(trimmed)) {
    throw new Error(`Invalid path segment for ${name}`);
  }
  return encodeURIComponent(trimmed);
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
 * Typed client for the Azure API Management Backend resource manager API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer <token>" } });
 * const page = await client.listBackendsByWorkspace({ ...scope });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  private collectionPath(scope: ScopeParams): string {
    return BASE_PATH.replace("{subscriptionId}", segment(scope.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(scope.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", segment(scope.serviceName, "serviceName"))
      .replace("{workspaceId}", segment(scope.workspaceId, "workspaceId"));
  }

  private entityPath(params: BackendParams): string {
    return `${this.collectionPath(params)}/${segment(params.backendId, "backendId")}`;
  }

  /** `GET /…/workspaces/{workspaceId}/backends` — list backends in a workspace. */
  async listBackendsByWorkspace(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<BackendCollection> {
    const response = await this.requestRaw(
      "GET",
      this.collectionPath(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      undefined,
      undefined,
      options
    );
    return parseBody(await response.text(), true) as BackendCollection;
  }

  /** `HEAD /…/backends/{backendId}` — entity tag of a backend. */
  async getBackendEntityTag(params: BackendParams, options: RequestOptions = {}): Promise<string> {
    const response = await this.requestRaw("HEAD", this.entityPath(params), {}, undefined, undefined, options);
    return response.headers.get("ETag") ?? response.headers.get("etag") ?? "";
  }

  /** `GET /…/backends/{backendId}` — details of a backend. */
  async getBackend(params: BackendParams, options: RequestOptions = {}): Promise<BackendContract> {
    const response = await this.requestRaw("GET", this.entityPath(params), {}, undefined, undefined, options);
    return parseBody(await response.text(), true) as BackendContract;
  }

  /** `PUT /…/backends/{backendId}` — create or replace a backend. */
  async createOrUpdateBackend(
    params: BackendParams,
    body: BackendContract,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    const response = await this.requestRaw(
      "PUT",
      this.entityPath(params),
      {},
      body,
      this.ifMatch(params),
      options
    );
    return parseBody(await response.text(), true) as BackendContract;
  }

  /** `PATCH /…/backends/{backendId}` — update an existing backend. */
  async updateBackend(
    params: BackendParams,
    body: BackendContract,
    options: RequestOptions = {}
  ): Promise<BackendContract> {
    const response = await this.requestRaw(
      "PATCH",
      this.entityPath(params),
      {},
      body,
      this.ifMatch(params),
      options
    );
    return parseBody(await response.text(), true) as BackendContract;
  }

  /** `DELETE /…/backends/{backendId}` — remove a backend. */
  async deleteBackend(params: BackendParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw("DELETE", this.entityPath(params), {}, undefined, this.ifMatch(params), options);
  }

  private ifMatch(params: BackendParams): Record<string, string> | undefined {
    return params.ifMatch === undefined ? undefined : { "If-Match": params.ifMatch };
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string> | undefined,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, { ...query, "api-version": API_VERSION });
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }

        const parsed = parseBody(await response.text(), false);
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
