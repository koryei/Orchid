/**
 * Zero-dependency TypeScript SDK for the Microsoft News Search API
 * (`apisguru-apis-microsoft.com-cognitiveservices-newssearch-1.0-swagger`).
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
  { method: "GET", path: "/news", operationId: "News_Category" },
  { method: "GET", path: "/news/search", operationId: "News_Search" },
  { method: "GET", path: "/news/trendingtopics", operationId: "News_Trending" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Header value accepted by the request builder. */
export type HeaderValue = string | undefined;

/** Adult-content filter values accepted by `safeSearch`. */
export type SafeSearch = "Off" | "Moderate" | "Strict";

/** Text decoration marker format accepted by `textFormat`. */
export type TextFormat = "Raw" | "Html";

/** Freshness window accepted by the News Search operation. */
export type Freshness = "Day" | "Week" | "Month";

/** A query object nested in a response payload. */
export interface Query {
  readonly _type?: string;
  readonly text?: string;
  readonly displayText?: string;
  readonly webSearchUrl?: string;
  readonly searchLink?: string;
  readonly thumbnail?: ImageObject;
}

/** An image media object. */
export interface ImageObject {
  readonly _type?: string;
  readonly contentUrl?: string;
  readonly thumbnailUrl?: string;
  readonly width?: number;
  readonly height?: number;
  readonly name?: string;
  readonly thumbnail?: ImageObject;
}

/** A provider or publisher of a creative work. */
export interface Thing {
  readonly _type?: string;
  readonly name?: string;
  readonly url?: string;
  readonly description?: string;
  readonly bingId?: string;
  readonly alternateName?: string;
  readonly image?: ImageObject;
}

/** A news article returned by the News Search and News Category operations. */
export interface NewsArticle extends Thing {
  readonly category?: string;
  readonly clusteredArticles?: readonly NewsArticle[];
  readonly headline?: boolean;
  readonly datePublished?: string;
  readonly wordCount?: number;
  readonly provider?: readonly Thing[];
  readonly thumbnailUrl?: string;
}

/** A trending news topic returned by the News Trending Topics operation. */
export interface NewsTopic extends Thing {
  readonly isBreakingNews?: boolean;
  readonly newsSearchUrl?: string;
  readonly query?: Query;
}

/** Answer payload returned by the News Search and News Category operations. */
export interface NewsAnswer {
  readonly _type?: string;
  readonly id?: string;
  readonly webSearchUrl?: string;
  readonly location?: string;
  readonly totalEstimatedMatches?: number;
  readonly value: readonly NewsArticle[];
  readonly followUpQueries?: readonly Query[];
}

/** Answer payload returned by the News Trending Topics operation. */
export interface TrendingTopicsAnswer {
  readonly _type?: string;
  readonly id?: string;
  readonly webSearchUrl?: string;
  readonly value: readonly NewsTopic[];
  readonly followUpQueries?: readonly Query[];
}

/** One error entry of an error response. */
export interface ApiErrorItem {
  readonly code?: string;
  readonly subCode?: string;
  readonly message?: string;
  readonly moreDetails?: string;
  readonly parameter?: string;
  readonly value?: string;
}

/** Error envelope returned by the API for failed requests. */
export interface ApiErrorBody {
  readonly _type?: string;
  readonly id?: string;
  readonly webSearchUrl?: string;
  readonly errors: readonly ApiErrorItem[];
}

/** Headers accepted by every operation. */
export interface CommonHeaders {
  /** Media type of the response; use `application/ld+json` for JSON-LD. */
  accept?: string;
  /** Comma-delimited user interface language list. */
  acceptLanguage?: string;
  /** User agent originating the request. */
  userAgent?: string;
  /** Bing client identifier persisted across requests. */
  clientId?: string;
  /** IPv4 or IPv6 address of the client device. */
  clientIp?: string;
  /** Semicolon-delimited `key:value` client location description. */
  location?: string;
}

/** Query parameters shared by every operation. */
export interface CommonQuery {
  /** Two-character country code where the results come from. */
  cc?: string;
  /** Number of news articles to return (default 10, maximum 100). */
  count?: number;
  /** Market where the results come from, e.g. `en-us`. */
  mkt?: string;
  /** Zero-based offset of the first news article to return. */
  offset?: number;
  /** Return the original article image instead of a thumbnail. */
  originalImg?: boolean;
  /** Adult-content filter. */
  safeSearch?: SafeSearch;
  /** User interface language (ISO 639-1 two-letter code). */
  setLang?: string;
  /** Whether display strings contain decoration markers. */
  textDecorations?: boolean;
  /** Marker format used for text decorations. */
  textFormat?: TextFormat;
}

/** Parameters accepted by {@link OrchidClient.getNewsCategory}. */
export interface CategoryParams extends CommonQuery, CommonHeaders {
  /** Article category, e.g. `sports`. */
  category?: string;
  /** Number of headline articles to return (default 12). */
  headlineCount?: number;
}

/** Parameters accepted by {@link OrchidClient.searchNews}. */
export interface SearchParams extends CommonQuery, CommonHeaders {
  /** The user's search query string (required, cannot be empty). */
  q: string;
  /** Filter by the date and time Bing discovered the news. */
  freshness?: Freshness;
  /** Sort order of the returned news, e.g. `Date`. */
  sortBy?: string;
}

/** Parameters accepted by {@link OrchidClient.getTrendingTopics}. */
export interface TrendingParams extends CommonQuery, CommonHeaders {
  /** Unix epoch time used to select trending topics. */
  since?: number;
  /** Sort order of the returned trending topics, e.g. `Date`. */
  sortBy?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `Ocp-Apim-Subscription-Key` value sent with every request. */
  subscriptionKey?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";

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

function assignQuery(target: Record<string, QueryValue>, entries: Record<string, QueryValue>): Record<string, QueryValue> {
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined) {
      target[key] = value;
    }
  }
  return target;
}

function commonQuery(params: CommonQuery): Record<string, QueryValue> {
  return {
    cc: params.cc,
    count: params.count,
    mkt: params.mkt,
    offset: params.offset,
    originalImg: params.originalImg,
    safeSearch: params.safeSearch,
    setLang: params.setLang,
    textDecorations: params.textDecorations,
    textFormat: params.textFormat,
  };
}

function commonHeaders(params: CommonHeaders): Record<string, HeaderValue> {
  return {
    Accept: params.accept,
    "Accept-Language": params.acceptLanguage,
    "User-Agent": params.userAgent,
    "X-MSEdge-ClientID": params.clientId,
    "X-MSEdge-ClientIP": params.clientIp,
    "X-Search-Location": params.location,
  };
}

/**
 * Typed client for the Microsoft News Search API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.NEWS_KEY });
 * const news = await client.searchNews({ q: "microsoft", mkt: "en-us" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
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

  /** `GET /news` (News_Category) — top news articles by category. */
  async getNewsCategory(params: CategoryParams = {}, options: RequestOptions = {}): Promise<NewsAnswer> {
    const query = assignQuery(commonQuery(params), {
      category: params.category,
      headlineCount: params.headlineCount,
    });
    return this.request<NewsAnswer>("GET", "/news", query, commonHeaders(params), options);
  }

  /** `GET /news/search` (News_Search) — news relevant to a search query. */
  async searchNews(params: SearchParams, options: RequestOptions = {}): Promise<NewsAnswer> {
    if (typeof params.q !== "string" || params.q.length === 0) {
      throw new Error("q is required and cannot be empty");
    }
    const query = assignQuery(commonQuery(params), {
      q: params.q,
      freshness: params.freshness,
      sortBy: params.sortBy,
    });
    return this.request<NewsAnswer>("GET", "/news/search", query, commonHeaders(params), options);
  }

  /** `GET /news/trendingtopics` (News_Trending) — currently trending news topics. */
  async getTrendingTopics(
    params: TrendingParams = {},
    options: RequestOptions = {}
  ): Promise<TrendingTopicsAnswer> {
    const query = assignQuery(commonQuery(params), {
      since: params.since,
      sortBy: params.sortBy,
    });
    return this.request<TrendingTopicsAnswer>("GET", "/news/trendingtopics", query, commonHeaders(params), options);
  }

  private buildHeaders(extra: Record<string, HeaderValue>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.subscriptionKey !== undefined) {
      headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
    }
    headers.set("X-BingApis-SDK", "true");
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== "") {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, HeaderValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const headers = this.buildHeaders(extraHeaders);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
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
