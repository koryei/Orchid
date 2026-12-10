/**
 * Zero-dependency TypeScript SDK for the ISBNdb API
 * (`apisguru-apis-isbndb.com-1.0.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Authenticate with the `x-api-key` header required by the OpenAPI document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/author/{name}", operationId: "getAuthor" },
  { method: "GET", path: "/authors/{query}", operationId: "searchAuthors" },
  { method: "GET", path: "/book/{isbn}", operationId: "getBook" },
  { method: "GET", path: "/books/{query}", operationId: "searchBooks" },
  { method: "GET", path: "/publisher/{name}", operationId: "getPublisher" },
  { method: "GET", path: "/publishers/{query}", operationId: "searchPublishers" },
  { method: "GET", path: "/search", operationId: "searchAll" },
  { method: "GET", path: "/stats", operationId: "getStats" },
  { method: "GET", path: "/subject/{name}", operationId: "getSubject" },
  { method: "GET", path: "/subjects/{query}", operationId: "searchSubjects" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A bag of query-string parameters. */
export type QueryParams = Record<string, QueryValue>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A book record as returned by the ISBNdb book database. */
export interface Book {
  readonly isbn?: string;
  readonly isbn13?: string;
  readonly title?: string;
  readonly title_long?: string;
  readonly authors?: readonly string[];
  readonly publisher?: string;
  readonly date_published?: string;
  readonly edition?: string;
  readonly format?: string;
  readonly pages?: number;
  readonly dimensions?: string;
  readonly language?: string;
  readonly dewey_decimal?: string;
  readonly overview?: string;
  readonly excerpt?: string;
  readonly synopsys?: string;
  readonly subjects?: readonly string[];
  readonly reviews?: readonly string[];
}

/** An author name plus the books written by that author. */
export interface Author {
  readonly author?: string;
  readonly books?: readonly Book[];
}

/** Result set of a query against the author database. */
export interface AuthorQueryResults {
  readonly authors?: readonly string[];
  readonly total?: number;
}

/** A publisher name plus a list of its books. */
export interface Publisher {
  readonly name?: string;
  readonly books?: readonly { readonly isbn?: string }[];
}

/** A subject record. */
export interface Subject {
  readonly subject?: string;
  readonly parent?: string;
}

/** Common pagination query parameters (page is 1-based, pageSize max 1000). */
export type Pagination = {
  readonly page?: string | number;
  readonly pageSize?: string | number;
};

/** Query parameters accepted by `GET /books/{query}`. */
export type BookSearchParams = Pagination & {
  readonly author?: string;
};

/** Query parameters accepted by `GET /search`. */
export type SearchParams = {
  readonly q?: string;
};

/** Constructor options for {@link IsbndbClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ISBNdb API key sent as the `x-api-key` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.isbndb.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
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

interface QueryHolder {
  readonly [key: string]: QueryValue;
}

function compactQuery(query: QueryHolder | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the ISBNdb API.
 *
 * @example
 * const client = new IsbndbClient({ apiKey: process.env.ISBNDB_API_KEY });
 * const book = await client.getBook("9780306406157");
 */
export class IsbndbClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey !== undefined && options.apiKey.length > 0) {
      headers["x-api-key"] = options.apiKey;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: QueryHolder
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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
    for (const [key, value] of Object.entries(compactQuery(query))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /author/{name}` — author details and their books. */
  async getAuthor(
    name: string,
    pagination: Pagination = {},
    options: RequestOptions = {}
  ): Promise<Author> {
    return this.request<Author>("GET", "/author/{name}", { name }, pagination, options);
  }

  /** `GET /authors/{query}` — search the author database. */
  async searchAuthors(
    query: string,
    pagination: Pagination = {},
    options: RequestOptions = {}
  ): Promise<AuthorQueryResults> {
    return this.request<AuthorQueryResults>(
      "GET",
      "/authors/{query}",
      { query },
      pagination,
      options
    );
  }

  /** `GET /book/{isbn}` — book details for an ISBN-10 or ISBN-13. */
  async getBook(isbn: string, options: RequestOptions = {}): Promise<Book> {
    return this.request<Book>("GET", "/book/{isbn}", { isbn }, undefined, options);
  }

  /** `GET /books/{query}` — search the book database. */
  async searchBooks(
    query: string,
    params: BookSearchParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/books/{query}", { query }, params, options);
  }

  /** `GET /publisher/{name}` — publisher details and their books. */
  async getPublisher(
    name: string,
    pagination: Pagination = {},
    options: RequestOptions = {}
  ): Promise<Publisher> {
    return this.request<Publisher>("GET", "/publisher/{name}", { name }, pagination, options);
  }

  /** `GET /publishers/{query}` — search the publisher database. */
  async searchPublishers(
    query: string,
    pagination: Pagination = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/publishers/{query}", { query }, pagination, options);
  }

  /** `GET /search` — free ElasticSearch 6 query string across every database. */
  async searchAll(params: SearchParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/search", {}, params, options);
  }

  /** `GET /stats` — status object about the ISBNdb database. */
  async getStats(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/stats", {}, undefined, options);
  }

  /** `GET /subject/{name}` — subject details. */
  async getSubject(name: string, options: RequestOptions = {}): Promise<Subject> {
    return this.request<Subject>("GET", "/subject/{name}", { name }, undefined, options);
  }

  /** `GET /subjects/{query}` — search the subject database. */
  async searchSubjects(
    query: string,
    pagination: Pagination = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>("GET", "/subjects/{query}", { query }, pagination, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryHolder | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new IsbndbClient(options)`. */
export function createClient(options: ClientOptions = {}): IsbndbClient {
  return new IsbndbClient(options);
}
