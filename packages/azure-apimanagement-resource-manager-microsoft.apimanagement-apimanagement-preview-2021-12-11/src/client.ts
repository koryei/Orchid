/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-11`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions",
    operationId: "PortalRevision_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalRevisions/{portalRevisionId}",
    operationId: "PortalRevision_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Developer portal revision contract. */
export interface PortalRevisionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalRevisionProperties;
}

/** Properties of a developer portal revision. */
export interface PortalRevisionProperties {
  readonly description?: string;
  readonly statusDetails?: string;
  readonly status?: string;
  readonly isCurrent?: boolean;
  readonly createdDateTime?: string;
  readonly updatedDateTime?: string;
}

/** Paged collection of portal revisions. */
export interface PortalRevisionCollection {
  readonly value?: readonly PortalRevisionContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Path parameters shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying a single portal revision. */
export interface RevisionParams extends ScopeParams {
  portalRevisionId: string;
}

/** OData filter/paging parameters accepted by the list operation. */
export interface ListParams extends ScopeParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value (default `2021-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterMs: number | null;

  constructor(message: string, status: number, body: unknown, retryAfterMs: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function parseRetryAfter(value: string | null): number | null {
  if (value === null || value.trim() === "") {
    return null;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    return Math.max(0, date - Date.now());
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure API Management REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const revisions = await client.portalRevisionListByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = base.endsWith("/") ? base.slice(0, -1) : base;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Render the shared `/service/{serviceName}` path prefix. */
  private servicePath(params: ScopeParams): string {
    if (!params.subscriptionId || !params.resourceGroupName || !params.serviceName) {
      throw new Error("subscriptionId, resourceGroupName and serviceName are required");
    }
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName)}` +
      `/providers/Microsoft.ApiManagement/service/${encodeSegment(params.serviceName)}` +
      "/portalRevisions"
    );
  }

  private revisionPath(params: RevisionParams): string {
    if (!params.portalRevisionId) {
      throw new Error("portalRevisionId is required");
    }
    return `${this.servicePath(params)}/${encodeSegment(params.portalRevisionId)}`;
  }

  /** `GET /portalRevisions` — lists developer portal revisions. */
  async portalRevisionListByService(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<PortalRevisionCollection> {
    return this.request<PortalRevisionCollection>(
      "GET",
      this.servicePath(params),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip, "api-version": this.apiVersion },
      options
    );
  }

  /** `HEAD /portalRevisions/{portalRevisionId}` — returns the ETag of a revision. */
  async portalRevisionGetEntityTag(params: RevisionParams, options: RequestOptions = {}): Promise<{ etag: string | null }> {
    const response = await this.send("HEAD", this.revisionPath(params), { "api-version": this.apiVersion }, options, {});
    return { etag: response.headers.get("ETag") ?? response.headers.get("etag") };
  }

  /** `GET /portalRevisions/{portalRevisionId}` — gets one revision. */
  async portalRevisionGet(
    params: RevisionParams,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>(
      "GET",
      this.revisionPath(params),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `PUT /portalRevisions/{portalRevisionId}` — creates or updates a revision. */
  async portalRevisionCreateOrUpdate(
    params: RevisionParams,
    body: PortalRevisionContract,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>(
      "PUT",
      this.revisionPath(params),
      { "api-version": this.apiVersion },
      options,
      body
    );
  }

  /** `PATCH /portalRevisions/{portalRevisionId}` — updates a revision or makes it current. */
  async portalRevisionUpdate(
    params: RevisionParams & { ifMatch: string },
    body: PortalRevisionContract,
    options: RequestOptions = {}
  ): Promise<PortalRevisionContract> {
    if (!params.ifMatch) {
      throw new Error("ifMatch is required for PATCH portalRevisions");
    }
    return this.request<PortalRevisionContract>(
      "PATCH",
      this.revisionPath(params),
      { "api-version": this.apiVersion },
      options,
      body,
      { "If-Match": params.ifMatch }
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
    const response = await this.send(method, path, query, options, extraHeaders, body);
    const text = await response.text();
    const parsed = parseBody(text);
    if (text.length > 0 && parsed === text) {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string>,
    body?: unknown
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${this.token}`);
        }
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

        if (response.ok) {
          return response;
        }

        const text = await response.text();
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        const error = new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text),
          retryAfterMs
        );
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(Math.min(retryAfterMs ?? this.baseDelayMs * (attempt + 1), 2_000));
          continue;
        }
        throw error;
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
