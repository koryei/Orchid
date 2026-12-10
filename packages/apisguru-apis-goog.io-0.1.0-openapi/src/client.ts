/**
 * Zero-dependency TypeScript SDK for the goog.io Unofficial Google Search API
 * (`apisguru-apis-goog.io-0.1.0-openapi`).
 *
 * Built only on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "Get the status of the API service" },
  { method: "GET", path: "/v1/crawl/{query}", operationId: "Crawl" },
  { method: "GET", path: "/v1/images/{query}", operationId: "Images" },
  { method: "GET", path: "/v1/news/{query}", operationId: "News" },
  { method: "GET", path: "/v1/search/{query}", operationId: "Search" },
  { method: "POST", path: "/v1/serp/", operationId: "serp" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** `GET /` response: service availability flag. */
export interface StatusResponse {
  readonly status?: boolean;
}

/** `GET /v1/crawl/{query}` response: raw SERP HTML plus optional answer/total. */
export interface CrawlResponse {
  readonly answer?: string | null;
  readonly results?: readonly string[];
  readonly total?: string | null;
}

/** One image hit of `GET /v1/images/{query}`. */
export interface ImageResult {
  readonly image?: { readonly alt?: string; readonly src?: string };
  readonly link?: { readonly domain?: string; readonly href?: string; readonly title?: string };
}

/** `GET /v1/images/{query}` response. */
export interface ImagesResponse {
  readonly answers?: readonly string[];
  readonly image_results?: readonly ImageResult[];
  readonly results?: readonly Record<string, unknown>[];
  readonly total?: number | null;
}

/** `GET /v1/news/{query}` response: Google News feed payload. */
export interface NewsResponse {
  readonly entries?: readonly Record<string, unknown>[];
  readonly feed?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** One organic result of `GET /v1/search/{query}`. */
export interface SearchResult {
  readonly description?: string;
  readonly link?: string;
  readonly title?: string;
}

/** `GET /v1/search/{query}` response. */
export interface SearchResponse {
  readonly answer?: string | null;
  readonly results?: readonly SearchResult[];
  readonly total?: string | null;
}

/** Request body of `POST /v1/serp/` (`SerpData`). */
export interface SerpData {
  readonly query: string;
  readonly website: string;
}

/** `POST /v1/serp/` response; `position` is `-1` when the website is absent. */
export interface SerpResponse {
  readonly position?: number;
  readonly query?: string;
  readonly searched_results?: number;
  readonly website?: string;
}

/** Validation error body (`422`). */
export interface ValidationError {
  readonly detail?: readonly Record<string, unknown>[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional `apikey` header value. */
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

const DEFAULT_BASE_URL = "https://api.goog.io";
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the goog.io search API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOOG_API_KEY });
 * const status = await client.getStatus();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /` — true when the API service is up. */
  async getStatus(options: RequestOptions = {}): Promise<StatusResponse> {
    return this.request<StatusResponse>("GET", "/", {}, options);
  }

  /** `GET /v1/crawl/{query}` — Google Search result page HTML for an advanced query. */
  async crawl(query: string, options: RequestOptions = {}): Promise<CrawlResponse> {
    return this.request<CrawlResponse>("GET", `/v1/crawl/${encodeSegment(query)}`, {}, options);
  }

  /** `GET /v1/images/{query}` — Google Image Search results. */
  async images(query: string, options: RequestOptions = {}): Promise<ImagesResponse> {
    return this.request<ImagesResponse>("GET", `/v1/images/${encodeSegment(query)}`, {}, options);
  }

  /** `GET /v1/news/{query}` — Google News feed, filterable via `q=...&ceid=US:en`. */
  async news(query: string, options: RequestOptions = {}): Promise<NewsResponse> {
    return this.request<NewsResponse>("GET", `/v1/news/${encodeSegment(query)}`, {}, options);
  }

  /** `GET /v1/search/{query}` — structured Google Search results (link, title, description). */
  async search(query: string, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request<SearchResponse>("GET", `/v1/search/${encodeSegment(query)}`, {}, options);
  }

  /** `POST /v1/serp/` — position of a website inside the SERP for a query. */
  async serp(data: SerpData, options: RequestOptions = {}): Promise<SerpResponse> {
    return this.request<SerpResponse>(
      "POST",
      "/v1/serp/",
      {},
      options,
      { query: data.query, website: data.website }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("apikey", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
