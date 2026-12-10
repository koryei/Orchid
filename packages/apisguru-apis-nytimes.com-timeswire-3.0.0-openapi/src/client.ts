/**
 * Zero-dependency TypeScript SDK for the NYTimes Times Newswire API
 * (`apisguru-apis-nytimes.com-timeswire-3.0.0-openapi`).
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
  { method: "GET", path: "/content.json", operationId: "content_by_url" },
  { method: "GET", path: "/content/{source}/{section}.json", operationId: "content_latest" },
  { method: "GET", path: "/content/{source}/{section}/{time-period}.json", operationId: "content_by_time_period" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Origin filter accepted by the newswire endpoints. */
export type Source = "all" | "nyt" | "iht";

/** One multimedia asset attached to an article. */
export interface Multimedia {
  readonly caption?: string;
  readonly copyright?: string;
  readonly format?: string;
  readonly height?: number;
  readonly subtype?: string;
  readonly type?: string;
  readonly url?: string;
  readonly width?: number;
}

/** One related link attached to an article. */
export interface RelatedUrl {
  readonly suggested_link_text?: string;
  readonly url?: string;
}

/** A Newswire article or blog post. */
export interface Article {
  readonly abstract?: string;
  readonly blog_name?: string;
  readonly byline?: string;
  readonly created_date?: string;
  readonly des_facet?: readonly string[];
  readonly geo_facet?: readonly string[];
  readonly headline?: string;
  readonly item_type?: string;
  readonly kicker?: string;
  readonly material_type_facet?: string;
  readonly multimedia?: readonly Multimedia[];
  readonly org_facet?: string;
  readonly per_facet?: readonly string[];
  readonly published_date?: string;
  readonly related_urls?: readonly RelatedUrl[];
  readonly section?: string;
  readonly short_url?: string;
  readonly source?: string;
  readonly subsection?: string;
  readonly thumbnail_standard?: string;
  readonly title?: string;
  readonly updated_date?: string;
  readonly url?: string;
}

/** Envelope returned by every newswire endpoint. */
export interface ArticleListResponse {
  readonly copyright?: string;
  readonly num_results?: number;
  readonly results?: readonly Article[];
  readonly status?: string;
}

/** Parameters accepted by {@link OrchidClient.contentByUrl}. */
export interface ContentByUrlParams {
  /** Complete URL of a specific news item, URL-encoded or backslash-escaped. */
  url: string;
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.contentLatest}. */
export interface ContentLatestParams {
  source: Source;
  section: string;
  limit?: number;
  offset?: number;
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.contentByTimePeriod}. */
export interface ContentByTimePeriodParams {
  source: Source;
  section: string;
  timePeriod: number;
  limit?: number;
  offset?: number;
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api-key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/news/v3";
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

/** Encode a single path segment, rejecting traversal and control characters. */
function segment(value: string | number, name: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
  }
  if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Invalid path parameter (traversal blocked): ${name}`);
  }
  return encodeURIComponent(raw);
}

function withLimitOffset(query: Record<string, QueryValue>, limit?: number, offset?: number): void {
  if (limit !== undefined) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      throw new Error("limit must be an integer between 1 and 20");
    }
    query.limit = limit;
  }
  if (offset !== undefined) {
    if (!Number.isInteger(offset) || offset < 0) {
      throw new Error("offset must be a non-negative integer");
    }
    query.offset = offset;
  }
}

/**
 * Typed client for the NYTimes Times Newswire API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.NYT_API_KEY });
 * const latest = await client.contentLatest({ source: "all", section: "all" });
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

  /** `GET /content.json` — a single news item looked up by its complete URL. */
  async contentByUrl(params: ContentByUrlParams, options: RequestOptions = {}): Promise<ArticleListResponse> {
    if (typeof params.url !== "string" || params.url.length === 0) {
      throw new Error("url is required");
    }
    return this.request<ArticleListResponse>(
      "GET",
      "/content.json",
      { url: params.url, "api-key": params.apiKey ?? this.apiKey },
      options
    );
  }

  /** `GET /content/{source}/{section}.json` — the latest items for a source and section. */
  async contentLatest(params: ContentLatestParams, options: RequestOptions = {}): Promise<ArticleListResponse> {
    const query: Record<string, QueryValue> = { "api-key": params.apiKey ?? this.apiKey };
    withLimitOffset(query, params.limit, params.offset);
    const path = `/content/${segment(params.source, "source")}/${segment(params.section, "section")}.json`;
    return this.request<ArticleListResponse>("GET", path, query, options);
  }

  /** `GET /content/{source}/{section}/{time-period}.json` — items published within the last `time-period` hours. */
  async contentByTimePeriod(
    params: ContentByTimePeriodParams,
    options: RequestOptions = {}
  ): Promise<ArticleListResponse> {
    if (!Number.isInteger(params.timePeriod) || params.timePeriod < 1) {
      throw new Error("time-period must be a positive integer");
    }
    const query: Record<string, QueryValue> = { "api-key": params.apiKey ?? this.apiKey };
    withLimitOffset(query, params.limit, params.offset);
    const path =
      `/content/${segment(params.source, "source")}/${segment(params.section, "section")}` +
      `/${segment(params.timePeriod, "time-period")}.json`;
    return this.request<ArticleListResponse>("GET", path, query, options);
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
        if (attempt < this.maxRetries && !options.signal?.aborted) {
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
