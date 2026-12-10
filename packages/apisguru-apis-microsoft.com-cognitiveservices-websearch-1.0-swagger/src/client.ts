/**
 * Zero-dependency TypeScript SDK for the Bing Web Search API (v7.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type Freshness = "Day" | "Week" | "Month";
export type SafeSearch = "Off" | "Moderate" | "Strict";
export type TextFormat = "Raw" | "Html";
export type AnswerType =
  | "WebPages"
  | "Images"
  | "SpellSuggestions"
  | "News"
  | "RelatedSearches"
  | "Videos"
  | "Computation"
  | "TimeZone";

export interface ImageObject {
  name?: string;
  contentUrl?: string;
  hostPageUrl?: string;
  thumbnailUrl?: string;
  webSearchUrl?: string;
  width?: number;
  height?: number;
}

export interface Query {
  text: string;
  displayText?: string;
  webSearchUrl?: string;
  searchLink?: string;
  thumbnail?: ImageObject;
}

export interface VideoObject extends ImageObject {
  embedHtml?: string;
  duration?: string;
  publisher?: Array<{ name?: string }>;
}

export interface WebPage {
  id?: string;
  name?: string;
  url?: string;
  displayUrl?: string;
  snippet?: string;
  dateLastCrawled?: string;
}

export interface WebPagesAnswer {
  id?: string;
  webSearchUrl?: string;
  totalEstimatedMatches?: number;
  value: WebPage[];
}

export interface NewsArticle {
  name?: string;
  url?: string;
  description?: string;
  category?: string;
  datePublished?: string;
}

export interface NewsAnswer {
  id?: string;
  value: NewsArticle[];
}

export interface ImagesAnswer {
  id?: string;
  nextOffset?: number;
  value: ImageObject[];
}

export interface VideosAnswer {
  id?: string;
  nextOffset?: number;
  value: VideoObject[];
}

export interface RelatedSearchesAnswer {
  id?: string;
  value: Query[];
}

export interface SpellSuggestionsAnswer {
  id?: string;
  value: Query[];
}

export interface ComputationAnswer {
  id?: string;
  expression: string;
  value: string;
}

export interface QueryContext {
  originalQuery: string;
  alteredQuery?: string;
  alterationOverrideQuery?: string;
  adultIntent?: boolean;
  askUserForLocation?: boolean;
  isTransactional?: boolean;
}

export interface RankingItem {
  answerType: AnswerType;
  resultIndex?: number;
  value?: { id?: string };
}

export interface RankingGroup {
  items: RankingItem[];
}

export interface RankingResponse {
  mainline?: RankingGroup;
  sidebar?: RankingGroup;
  pole?: RankingGroup;
}

export interface SearchResponse {
  _type?: string;
  id?: string;
  webSearchUrl?: string;
  queryContext?: QueryContext;
  webPages?: WebPagesAnswer;
  images?: ImagesAnswer;
  news?: NewsAnswer;
  videos?: VideosAnswer;
  relatedSearches?: RelatedSearchesAnswer;
  spellSuggestions?: SpellSuggestionsAnswer;
  computation?: ComputationAnswer;
  rankingResponse?: RankingResponse;
}

export interface ErrorDetail {
  code: string;
  message: string;
  subCode?: string;
  moreDetails?: string;
  parameter?: string;
  value?: string;
}

export interface ErrorResponse {
  _type?: string;
  id?: string;
  errors: ErrorDetail[];
}

export interface WebSearchParams {
  q: string;
  answerCount?: number;
  cc?: string;
  count?: number;
  freshness?: Freshness;
  mkt?: string;
  offset?: number;
  promote?: readonly AnswerType[];
  responseFilter?: readonly AnswerType[];
  safeSearch?: SafeSearch;
  setLang?: string;
  textDecorations?: boolean;
  textFormat?: TextFormat;
  accept?: string;
  acceptLanguage?: string;
  pragma?: string;
  userAgent?: string;
  clientId?: string;
  clientIp?: string;
  location?: string;
  bingApisSdk?: string;
  headers?: Record<string, string>;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/search", operationId: "Web_Search" },
];

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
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
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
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

function queryEntries(params: WebSearchParams): Record<string, string | undefined> {
  return {
    q: params.q,
    answerCount: params.answerCount === undefined ? undefined : String(params.answerCount),
    cc: params.cc,
    count: params.count === undefined ? undefined : String(params.count),
    freshness: params.freshness,
    mkt: params.mkt,
    offset: params.offset === undefined ? undefined : String(params.offset),
    promote: params.promote?.join(","),
    responseFilter: params.responseFilter?.join(","),
    safeSearch: params.safeSearch,
    setLang: params.setLang,
    textDecorations: params.textDecorations === undefined ? undefined : String(params.textDecorations),
    textFormat: params.textFormat,
  };
}

function headerEntries(params: WebSearchParams): Record<string, string | undefined> {
  return {
    "X-BingApis-SDK": params.bingApisSdk ?? "true",
    Accept: params.accept,
    "Accept-Language": params.acceptLanguage,
    Pragma: params.pragma,
    "User-Agent": params.userAgent,
    "X-MSEdge-ClientID": params.clientId,
    "X-MSEdge-ClientIP": params.clientIp,
    "X-Search-Location": params.location,
  };
}

export class WebSearchClient {
  private readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildHeaders(params: WebSearchParams, key: string | undefined): Headers {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeaderValue(value));
    }
    for (const [name, value] of Object.entries(headerEntries(params))) {
      if (value !== undefined && value !== "") {
        headers.set(name, sanitizeHeaderValue(value));
      }
    }
    for (const [name, value] of Object.entries(params.headers ?? {})) {
      headers.set(name, sanitizeHeaderValue(value));
    }
    if (key) {
      headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(key));
    }
    return headers;
  }

  private async request<T>(path: string, params: WebSearchParams, key: string | undefined): Promise<T> {
    const url = buildUrl(this.baseUrl, path, queryEntries(params));
    const headers = this.buildHeaders(params, key);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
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

  /** Search the web for a query (GET /search). */
  async webSearch(params: WebSearchParams): Promise<SearchResponse> {
    if (!params.q || params.q.trim().length === 0) {
      throw new Error("q is required");
    }
    const key = this.subscriptionKey;
    if (!key) {
      throw new Error("subscriptionKey is required");
    }
    return this.request<SearchResponse>("/search", params, key);
  }
}

export function createClient(options: ClientOptions = {}): WebSearchClient {
  return new WebSearchClient(options);
}
