/**
 * Zero-dependency TypeScript SDK for the Notion API
 * (`apisguru-apis-notion.com-1.0.0-openapi`).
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
  { method: "DELETE", path: "/v1/blocks/{id}", operationId: "deleteABlock" },
  { method: "GET", path: "/v1/blocks/{id}", operationId: "retrieveABlock" },
  { method: "PATCH", path: "/v1/blocks/{id}", operationId: "updateABlock" },
  { method: "GET", path: "/v1/blocks/{id}/children", operationId: "retrieveBlockChildren" },
  { method: "PATCH", path: "/v1/blocks/{id}/children", operationId: "appendBlockChildren" },
  { method: "GET", path: "/v1/comments", operationId: "retrieveComments" },
  { method: "GET", path: "/v1/databases/{id}", operationId: "retrieveADatabase" },
  { method: "PATCH", path: "/v1/databases/{id}", operationId: "updateADatabase" },
  { method: "POST", path: "/v1/databases/{id}/query", operationId: "queryADatabase" },
  { method: "GET", path: "/v1/pages/{id}", operationId: "retrieveAPage" },
  { method: "PATCH", path: "/v1/pages/{id}", operationId: "updatePageProperties" },
  {
    method: "GET",
    path: "/v1/pages/{page_id}/properties/{property_id}",
    operationId: "retrieveAPagePropertyItem",
  },
  { method: "GET", path: "/v1/users/{id}", operationId: "retrieveAUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload accepted or returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Path parameters shared by every resource-scoped operation. */
export interface IdParams {
  id: string;
}

/** Optional `Notion-Version` header accepted by every operation. */
export interface VersionParams {
  notionVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization` on every request. */
  token?: string;
  /** `Notion-Version` header applied to every request. */
  notionVersion?: string;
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

/** Internal request descriptor. */
interface RequestSpec {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: JsonObject;
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://api.notion.com";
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
 * Typed client for the Notion API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NOTION_TOKEN });
 * const page = await client.retrieveAPage({ id: "page-id" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly notionVersion: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.notionVersion = options.notionVersion;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Unresolved path template: ${resolved}`);
    }
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/blocks/{id}` - Delete a block. */
  deleteABlock(params: IdParams & VersionParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/blocks/{id}", {
      pathParams: { id: params.id },
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `GET /v1/blocks/{id}` - Retrieve a block. */
  retrieveABlock(params: IdParams & VersionParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/blocks/{id}", {
      pathParams: { id: params.id },
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `PATCH /v1/blocks/{id}` - Update a block. */
  updateABlock(
    params: IdParams & VersionParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/blocks/{id}", {
      pathParams: { id: params.id },
      body: params.body ?? {},
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `GET /v1/blocks/{id}/children` - Retrieve block children. */
  retrieveBlockChildren(
    params: IdParams & VersionParams & { pageSize?: string | number },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/blocks/{id}/children", {
      pathParams: { id: params.id },
      query: { page_size: params.pageSize },
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `PATCH /v1/blocks/{id}/children` - Append block children. */
  appendBlockChildren(
    params: IdParams & VersionParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/blocks/{id}/children", {
      pathParams: { id: params.id },
      body: params.body ?? {},
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `GET /v1/comments` - Retrieve comments. */
  retrieveComments(
    params: VersionParams & { blockId?: string; pageSize?: string | number; body?: JsonObject } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/comments", {
      query: { block_id: params.blockId, page_size: params.pageSize },
      body: params.body,
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `GET /v1/databases/{id}` - Retrieve a database. */
  retrieveADatabase(params: IdParams & VersionParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/databases/{id}", {
      pathParams: { id: params.id },
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `PATCH /v1/databases/{id}` - Update a database. */
  updateADatabase(
    params: IdParams & VersionParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/databases/{id}", {
      pathParams: { id: params.id },
      body: params.body ?? {},
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `POST /v1/databases/{id}/query` - Query a database. */
  queryADatabase(
    params: IdParams & VersionParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/databases/{id}/query", {
      pathParams: { id: params.id },
      body: params.body ?? {},
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `GET /v1/pages/{id}` - Retrieve a page. */
  retrieveAPage(params: IdParams & VersionParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/pages/{id}", {
      pathParams: { id: params.id },
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `PATCH /v1/pages/{id}` - Update page properties. */
  updatePageProperties(
    params: IdParams & VersionParams & { body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/pages/{id}", {
      pathParams: { id: params.id },
      body: params.body ?? {},
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `GET /v1/pages/{page_id}/properties/{property_id}` - Retrieve a page property item. */
  retrieveAPagePropertyItem(
    params: { pageId: string; propertyId: string } & VersionParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/pages/{page_id}/properties/{property_id}", {
      pathParams: { page_id: params.pageId, property_id: params.propertyId },
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  /** `GET /v1/users/{id}` - Retrieve a user. */
  retrieveAUser(params: IdParams & VersionParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/users/{id}", {
      pathParams: { id: params.id },
      headers: this.versionHeader(params.notionVersion),
      signal: options.signal,
    });
  }

  private versionHeader(override?: string): Record<string, string> {
    const version = override ?? this.notionVersion;
    return version === undefined ? {} : { "Notion-Version": version };
  }

  private async request<T>(method: string, path: string, spec: RequestSpec): Promise<T> {
    const url = this.buildUrl(path, spec.pathParams, spec.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (spec.headers) {
          for (const [key, value] of Object.entries(spec.headers)) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(spec.body);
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
        spec.signal?.removeEventListener("abort", forwardAbort);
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
