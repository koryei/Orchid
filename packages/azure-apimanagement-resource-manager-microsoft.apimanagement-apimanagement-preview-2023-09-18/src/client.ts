/**
 * Zero-dependency TypeScript SDK for the Azure API Management Documentation
 * resource manager (`2023-09-01-preview`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PREFIX, operationId: "Documentation_ListByService" },
  { method: "HEAD", path: `${SERVICE_PREFIX}/{documentationId}`, operationId: "Documentation_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PREFIX}/{documentationId}`, operationId: "Documentation_Get" },
  { method: "PUT", path: `${SERVICE_PREFIX}/{documentationId}`, operationId: "Documentation_CreateOrUpdate" },
  { method: "PATCH", path: `${SERVICE_PREFIX}/{documentationId}`, operationId: "Documentation_Update" },
  { method: "DELETE", path: `${SERVICE_PREFIX}/{documentationId}`, operationId: "Documentation_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path/query values shared by every documentation operation. */
export interface Scope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}

/** Contract describing a Documentation entity. */
export interface DocumentationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly title?: string;
    readonly content?: string;
    readonly [key: string]: unknown;
  };
}

/** Update payload for a Documentation entity. */
export interface DocumentationUpdateContract {
  readonly properties?: {
    readonly title?: string;
    readonly content?: string;
  };
}

/** Paged collection of Documentation entities. */
export interface DocumentationCollection {
  readonly value?: readonly DocumentationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Optional list filters. */
export interface ListOptions {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Conditional-request options (`If-Match`). */
export interface EntityOptions extends RequestOptions {
  ifMatch?: string;
}

/** Constructor options for {@link ApiManagementDocumentationClient}. */
export interface ClientOptions {
  baseUrl?: string;
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  apiVersion?: string;
  /** Bearer token sent as `Authorization`. */
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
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

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management Documentation API.
 *
 * @example
 * const client = new ApiManagementDocumentationClient({ accessToken, subscriptionId, resourceGroupName, serviceName });
 * const docs = await client.listByService();
 */
export class ApiManagementDocumentationClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly resourceGroupName: string;
  private readonly serviceName: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.resourceGroupName = options.resourceGroupName ?? "";
    this.serviceName = options.serviceName ?? "";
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

  private collectionPath(scope: Partial<Scope>): string {
    const sub = encodeSegment(scope.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const rg = encodeSegment(scope.resourceGroupName ?? this.resourceGroupName, "resourceGroupName");
    const svc = encodeSegment(scope.serviceName ?? this.serviceName, "serviceName");
    return `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.ApiManagement/service/${svc}/documentations`;
  }

  private entityPath(scope: Partial<Scope>, documentationId: string): string {
    return `${this.collectionPath(scope)}/${encodeSegment(documentationId, "documentationId")}`;
  }

  private version(scope: Partial<Scope>): string {
    return scope.apiVersion ?? this.apiVersion;
  }

  /** `GET /documentations` — lists all Documentations of the service instance. */
  async listByService(
    scope: Partial<Scope> = {},
    options: ListOptions & RequestOptions = {}
  ): Promise<DocumentationCollection> {
    return this.request<DocumentationCollection>("GET", this.collectionPath(scope), {
      "$filter": options.filter,
      "$top": options.top,
      "$skip": options.skip,
      "api-version": this.version(scope),
    }, options);
  }

  /** `HEAD /documentations/{documentationId}` — returns the current ETag. */
  async getEntityTag(
    documentationId: string,
    scope: Partial<Scope> = {},
    options: RequestOptions = {}
  ): Promise<{ readonly etag: string | null }> {
    const response = await this.requestRaw("HEAD", this.entityPath(scope, documentationId), {
      "api-version": this.version(scope),
    }, options);
    return { etag: response.headers.get("ETag") };
  }

  /** `GET /documentations/{documentationId}` — gets one Documentation. */
  async get(
    documentationId: string,
    scope: Partial<Scope> = {},
    options: RequestOptions = {}
  ): Promise<DocumentationContract> {
    return this.request<DocumentationContract>("GET", this.entityPath(scope, documentationId), {
      "api-version": this.version(scope),
    }, options);
  }

  /** `PUT /documentations/{documentationId}` — creates or updates a Documentation. */
  async createOrUpdate(
    documentationId: string,
    body: DocumentationContract,
    scope: Partial<Scope> = {},
    options: EntityOptions = {}
  ): Promise<DocumentationContract> {
    return this.request<DocumentationContract>("PUT", this.entityPath(scope, documentationId), {
      "api-version": this.version(scope),
    }, options, body);
  }

  /** `PATCH /documentations/{documentationId}` — updates an existing Documentation. */
  async update(
    documentationId: string,
    body: DocumentationUpdateContract,
    scope: Partial<Scope> = {},
    options: EntityOptions = {}
  ): Promise<DocumentationContract> {
    return this.request<DocumentationContract>("PATCH", this.entityPath(scope, documentationId), {
      "api-version": this.version(scope),
    }, options, body);
  }

  /** `DELETE /documentations/{documentationId}` — deletes one Documentation. */
  async remove(
    documentationId: string,
    scope: Partial<Scope> = {},
    options: EntityOptions = {}
  ): Promise<void> {
    await this.requestRaw("DELETE", this.entityPath(scope, documentationId), {
      "api-version": this.version(scope),
    }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: EntityOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.requestRaw(method, path, query, options, body);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions & EntityOptions,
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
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

/** Convenience factory mirroring `new ApiManagementDocumentationClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementDocumentationClient {
  return new ApiManagementDocumentationClient(options);
}
