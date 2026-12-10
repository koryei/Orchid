/**
 * Zero-dependency TypeScript SDK for the Peel Tune-in API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Any JSON-compatible value returned by the Tune-in service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Query parameters for GET /hashtag/related. */
export interface RelatedHashtagsParams {
  /** Unique ID for a show. */
  showID: string;
  /** Time window in seconds (default is 2 hours). */
  timeWindow?: string;
}

/** Query parameters for GET /hashtag/trendingShows. */
export interface TrendingShowsParams {
  /** Number of trending shows (default is 20). */
  limit?: string;
  /** Time window in seconds (default is 2 hours). */
  timeWindow?: string;
}

/** Query parameters for GET /hashtag/tuneinlinks. */
export interface TuneinLinksParams {
  /** Text from a social networking conversation. */
  tweet?: string;
  /** Comma separated list of hashtags and @mentions. */
  hashtags?: string;
  /** Unique ID for a show. */
  showID?: string;
}

/** Path parameters for GET /status/{showID}. */
export interface StatusesParams {
  /** Unique ID for a show. */
  showID: string;
}

export interface RetryOptions {
  /** Maximum number of retries after the first attempt. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  /** Overrides the server origin from the OpenAPI document. */
  baseUrl?: string;
  /** Injectable fetch implementation, useful for tests. */
  fetch?: typeof globalThis.fetch;
  /** Extra headers sent with every request. */
  headers?: Record<string, string>;
}

/** Error raised for non-2xx responses, malformed payloads and transport failures. */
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

export const DEFAULT_BASE_URL = "http://hashtag.peel-ci.com";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/hashtag/related", operationId: "getRelatedHashtags" },
  { method: "GET", path: "/hashtag/trendingShows", operationId: "getTrendingShows" },
  { method: "GET", path: "/hashtag/tuneinlinks", operationId: "getTuneinLinks" },
  { method: "GET", path: "/health", operationId: "getHealth" },
  { method: "GET", path: "/status/{showID}", operationId: "getStatuses" },
];

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function encodePathSegment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.includes("..") || encoded.includes("/")) {
    throw new Error("Invalid path segment");
  }
  return encoded;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the Peel Tune-in machine learning service.
 *
 * Five read-only operations are exposed: related hashtags, trending shows,
 * tune-in links, service health and the statuses of a show.
 */
export class PeelTuneinClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(path: string, query: QueryParams = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets related hashtags for a show (GET /hashtag/related). */
  getRelatedHashtags(params: RelatedHashtagsParams): Promise<JsonValue> {
    return this.request<JsonValue>("/hashtag/related", {
      showID: params.showID,
      timeWindow: params.timeWindow,
    });
  }

  /** Gets trending shows (GET /hashtag/trendingShows). */
  getTrendingShows(params: TrendingShowsParams = {}): Promise<JsonValue> {
    return this.request<JsonValue>("/hashtag/trendingShows", {
      limit: params.limit,
      timeWindow: params.timeWindow,
    });
  }

  /** Gets tune-in URLs from a tweet, hashtags, @mentions or a show ID (GET /hashtag/tuneinlinks). */
  getTuneinLinks(params: TuneinLinksParams = {}): Promise<JsonValue> {
    return this.request<JsonValue>("/hashtag/tuneinlinks", {
      tweet: params.tweet,
      hashtags: params.hashtags,
      showID: params.showID,
    });
  }

  /** Gets the health of the Tune-in service including its uptime (GET /health). */
  getHealth(): Promise<JsonValue> {
    return this.request<JsonValue>("/health");
  }

  /** Gets the last 100 statuses for a show (GET /status/{showID}). */
  getStatuses(params: StatusesParams): Promise<JsonValue> {
    return this.request<JsonValue>(`/status/${encodePathSegment(params.showID)}`);
  }
}

/** Creates a Tune-in client with the given options. */
export function createClient(options: ClientOptions = {}): PeelTuneinClient {
  return new PeelTuneinClient(options);
}
