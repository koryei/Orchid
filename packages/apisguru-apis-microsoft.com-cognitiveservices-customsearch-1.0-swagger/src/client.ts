/**
 * Zero-dependency TypeScript SDK for the Bing Custom Search API
 * (Microsoft Cognitive Services, v7.0).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface QueryContext {
  readonly _type?: string;
  adultIntent?: boolean;
  alterationOverrideQuery?: string;
  alteredQuery?: string;
  originalQuery: string;
}

export interface Thing {
  readonly _type?: string;
  bingId?: string;
  description?: string;
  id?: string;
  name?: string;
  url?: string;
  webSearchUrl?: string;
}

export interface WebMetaTag {
  content?: string;
  name?: string;
}

export interface WebPage extends Thing {
  dateLastCrawled?: string;
  deepLinks?: WebPage[];
  displayUrl?: string;
  searchTags?: WebMetaTag[];
  snippet?: string;
  text?: string;
  thumbnailUrl?: string;
  provider?: Thing[];
}

export interface WebWebAnswer {
  readonly _type?: string;
  followUpQueries?: Query[];
  isFamilyFriendly?: boolean;
  queryContext?: QueryContext;
  someResultsRemoved?: boolean;
  totalEstimatedMatches?: number;
  value: WebPage[];
  webSearchUrl?: string;
}

export interface Query {
  displayText?: string;
  searchLink?: string;
  text: string;
  webSearchUrl?: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  moreDetails?: string;
  parameter?: string;
  subCode?: string;
  value?: string;
}

export interface ErrorResponse {
  readonly _type?: string;
  errors: ApiErrorBody[];
  id?: string;
  webSearchUrl?: string;
}

export interface SearchResponse {
  readonly _type?: string;
  id?: string;
  queryContext?: QueryContext;
  webPages?: WebWebAnswer;
  webSearchUrl?: string;
}

export type SafeSearch = "Off" | "Moderate" | "Strict";
export type TextFormat = "Raw" | "Html";

/** Header parameters accepted by GET /search. */
export interface SearchHeaders {
  accept?: string;
  acceptLanguage?: string;
  userAgent?: string;
  clientId?: string;
  clientIp?: string;
  location?: string;
  bingApisSdk?: string;
}

/** Query parameters accepted by GET /search. */
export interface CustomSearchParams {
  /** The identifier for the custom search configuration. */
  customConfig: string;
  /** The user's search query term. May not be empty. */
  q: string;
  /** 2-character country code; this API supports only "us". */
  cc?: string;
  /** Number of results to return (default 10, max 50). */
  count?: number;
  /** Market code such as en-US; mutually exclusive with cc. */
  mkt?: string;
  /** Zero-based offset of results to skip. */
  offset?: number;
  /** Adult content filter. */
  safeSearch?: SafeSearch;
  /** ISO 639-1 interface language code. */
  setLang?: string;
  /** Whether display strings contain decoration markers. */
  textDecorations?: boolean;
  /** Marker format used for text decorations. */
  textFormat?: TextFormat;
  /** Optional per-request headers. */
  headers?: SearchHeaders;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  /** API key sent in the Ocp-Apim-Subscription-Key header. */
  apiKey?: string;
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
  { method: "GET", path: "/search", operationId: "CustomInstance_Search" },
];

export const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bingcustomsearch/v7.0";

const SUBSCRIPTION_KEY_HEADER = "Ocp-Apim-Subscription-Key";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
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

function toQueryRecord(params: CustomSearchParams): Record<string, string | undefined> {
  return {
    customConfig: params.customConfig,
    q: params.q,
    cc: params.cc,
    count: params.count === undefined ? undefined : String(params.count),
    mkt: params.mkt,
    offset: params.offset === undefined ? undefined : String(params.offset),
    safeSearch: params.safeSearch,
    setLang: params.setLang,
    textDecorations: params.textDecorations === undefined ? undefined : String(params.textDecorations),
    textFormat: params.textFormat,
  };
}

export class CustomSearchClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildHeaders(extra: SearchHeaders | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey) {
      headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
    }
    headers.set("X-BingApis-SDK", sanitizeHeaderValue(extra?.bingApisSdk ?? "true"));
    if (extra?.accept) headers.set("Accept", sanitizeHeaderValue(extra.accept));
    if (extra?.acceptLanguage) headers.set("Accept-Language", sanitizeHeaderValue(extra.acceptLanguage));
    if (extra?.userAgent) headers.set("User-Agent", sanitizeHeaderValue(extra.userAgent));
    if (extra?.clientId) headers.set("X-MSEdge-ClientID", sanitizeHeaderValue(extra.clientId));
    if (extra?.clientIp) headers.set("X-MSEdge-ClientIP", sanitizeHeaderValue(extra.clientIp));
    if (extra?.location) headers.set("X-Search-Location", sanitizeHeaderValue(extra.location));
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    extraHeaders: SearchHeaders | undefined
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.buildHeaders(extraHeaders),
          signal: controller.signal,
        });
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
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

  /**
   * Send a search query to Bing and get back web pages found in the custom view
   * of the web (GET /search).
   */
  async search(params: CustomSearchParams): Promise<SearchResponse> {
    if (!params.customConfig) {
      throw new Error("customConfig is required");
    }
    if (!params.q) {
      throw new Error("q is required");
    }
    return this.request<SearchResponse>("GET", "/search", toQueryRecord(params), params.headers);
  }
}

export function createClient(options: ClientOptions = {}): CustomSearchClient {
  return new CustomSearchClient(options);
}
