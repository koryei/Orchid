/**
 * Zero-dependency TypeScript SDK for the Google Library Agent API
 * (`apisguru-apis-googleapis.com-libraryagent-v1-openapi`).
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
  { method: "GET", path: "/v1/shelves", operationId: "libraryagent.shelves.list" },
  { method: "GET", path: "/v1/{name}", operationId: "libraryagent.shelves.books.get" },
  { method: "POST", path: "/v1/{name}:borrow", operationId: "libraryagent.shelves.books.borrow" },
  { method: "POST", path: "/v1/{name}:return", operationId: "libraryagent.shelves.books.return" },
  { method: "GET", path: "/v1/{parent}/books", operationId: "libraryagent.shelves.books.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single book in the library. */
export interface Book {
  readonly name?: string;
  readonly author?: string;
  readonly title?: string;
  readonly read?: boolean;
}

/** A Shelf contains a collection of books with a theme. */
export interface Shelf {
  readonly name?: string;
  readonly theme?: string;
}

/** Response message for LibraryAgent.ListShelves. */
export interface ListShelvesResponse {
  readonly shelves?: readonly Shelf[];
  readonly nextPageToken?: string;
}

/** Response message for LibraryAgent.ListBooks. */
export interface ListBooksResponse {
  readonly books?: readonly Book[];
  readonly nextPageToken?: string;
}

/**
 * Query parameters shared by every Google API method
 * (`components.parameters` of the OpenAPI document).
 */
export interface CommonParams {
  /** V1 error format: `"1"` or `"2"` (sent as `$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Paging parameters for `GET /v1/shelves`. */
export interface ListShelvesParams extends CommonParams {
  /** Requested page size. */
  pageSize?: number;
  /** Token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Paging parameters for `GET /v1/{parent}/books`. */
export interface ListBooksParams extends CommonParams {
  /** Requested page size. */
  pageSize?: number;
  /** Token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Constructor options for {@link LibraryAgentClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://libraryagent.googleapis.com";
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

/** Encode one path segment, rejecting traversal and separator characters. */
function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value === "." || value === ".." || /[/\\?#%\u0000-\u001f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Encode a Google resource name (`shelves/1/books/2`) parameter.
 *
 * Each `/`-separated segment is validated and encoded individually so that
 * traversal sequences and injected query/fragment separators are impossible.
 */
function encodeResourceName(value: string): string {
  const segments = value.split("/");
  if (segments.length === 0) {
    throw new Error("Empty path parameter");
  }
  return segments.map(encodeSegment).join("/");
}

const COMMON_QUERY_KEYS: readonly (readonly [keyof CommonParams, string])[] = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [field, name] of COMMON_QUERY_KEYS) {
    const value = params[field];
    if (value !== undefined && value !== null && value !== "") {
      query[name] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Google Library Agent API.
 *
 * @example
 * const client = new LibraryAgentClient({ accessToken: token });
 * const shelves = await client.listShelves({ pageSize: 10 });
 */
export class LibraryAgentClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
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

  /** `GET /v1/shelves` — lists shelves. */
  async listShelves(params: ListShelvesParams = {}, options: RequestOptions = {}): Promise<ListShelvesResponse> {
    return this.request<ListShelvesResponse>("GET", "/v1/shelves", {
      ...commonQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /v1/{name}` — gets a book, returning NOT_FOUND if it does not exist. */
  async getBook(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Book> {
    return this.request<Book>("GET", `/v1/${encodeResourceName(name)}`, commonQuery(params), options);
  }

  /** `POST /v1/{name}:borrow` — borrows a book from the library. */
  async borrowBook(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Book> {
    return this.request<Book>("POST", `/v1/${encodeResourceName(name)}:borrow`, commonQuery(params), options);
  }

  /** `POST /v1/{name}:return` — returns a book to the library. */
  async returnBook(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Book> {
    return this.request<Book>("POST", `/v1/${encodeResourceName(name)}:return`, commonQuery(params), options);
  }

  /** `GET /v1/{parent}/books` — lists books in a shelf. */
  async listBooks(parent: string, params: ListBooksParams = {}, options: RequestOptions = {}): Promise<ListBooksResponse> {
    return this.request<ListBooksResponse>("GET", `/v1/${encodeResourceName(parent)}/books`, {
      ...commonQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new LibraryAgentClient(options)`. */
export function createClient(options: ClientOptions = {}): LibraryAgentClient {
  return new LibraryAgentClient(options);
}
