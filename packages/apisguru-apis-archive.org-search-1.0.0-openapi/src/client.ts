/**
 * Zero-dependency TypeScript SDK for the Internet Archive Search Services API
 * (`apisguru-apis-archive.org-search-1.0.0-openapi`).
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
  { method: "GET", path: "/search/v1/fields", operationId: "listFields" },
  { method: "GET", path: "/search/v1/organic", operationId: "searchOrganic" },
  { method: "GET", path: "/search/v1/scrape", operationId: "scrapeSearch" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The name of a metadata field that can be requested. */
export type Field = string;

/** One item returned by a search query (object of fields and values). */
export type Hit = Record<string, unknown>;

/** Scroll handle returned by the scrape endpoint. */
export type Cursor = string;

/** The result of an organic search request. */
export interface OrganicResult {
  readonly count?: number;
  readonly items?: readonly Hit[];
  readonly total?: number;
}

/** The result of a scrape request. */
export interface ScrapeResult {
  readonly count?: number;
  readonly cursor?: Cursor;
  readonly items?: readonly Hit[];
  readonly previous?: Cursor;
  readonly total?: number;
}

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}

/** Shared parameters accepted by every operation. */
export interface CommonParams {
  /** JSON-P callback name; wraps the payload as `callback(data)`. */
  callback?: string;
}

/** Parameters accepted by {@link OrchidClient.searchOrganic}. */
export interface OrganicParams extends CommonParams {
  /** Lucene-type search query. */
  q?: string;
  /** Metadata field to restrict the projection to. */
  field?: string;
  /** Number of query results to return (10–10000, default 1000). */
  size?: number;
  /** Request the total only, without hits. */
  totalOnly?: boolean;
}

/** Parameters accepted by {@link OrchidClient.scrapeSearch}. */
export interface ScrapeParams extends OrganicParams {
  /** Sort collation expression. */
  sort?: string;
  /** Cursor for scrolling (used for subsequent calls). */
  cursor?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://api.archive.org";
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
 * Typed client for the Internet Archive Search Services API.
 *
 * @example
 * const client = new OrchidClient();
 * const fields = await client.listFields();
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

  /** `GET /search/v1/fields` — fields that can be requested. */
  async listFields(params: CommonParams = {}, options: RequestOptions = {}): Promise<Field[]> {
    return this.request<Field[]>("GET", "/search/v1/fields", { callback: params.callback }, options);
  }

  /** `GET /search/v1/organic` — relevance-based search results. */
  async searchOrganic(params: OrganicParams = {}, options: RequestOptions = {}): Promise<OrganicResult> {
    return this.request<OrganicResult>("GET", "/search/v1/organic", this.searchQuery(params), options);
  }

  /** `GET /search/v1/scrape` — scrape results with a scrolling cursor. */
  async scrapeSearch(params: ScrapeParams = {}, options: RequestOptions = {}): Promise<ScrapeResult> {
    return this.request<ScrapeResult>(
      "GET",
      "/search/v1/scrape",
      { ...this.searchQuery(params), sort: params.sort, cursor: params.cursor },
      options
    );
  }

  private searchQuery(params: OrganicParams): Record<string, QueryValue> {
    return {
      q: params.q,
      field: params.field,
      size: params.size,
      total_only: params.totalOnly,
      callback: params.callback,
    };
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
