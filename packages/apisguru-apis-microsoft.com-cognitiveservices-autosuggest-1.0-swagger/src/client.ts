/**
 * Zero-dependency TypeScript SDK for the Bing AutoSuggest API
 * (Microsoft Cognitive Services).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type SafeSearch = "Off" | "Moderate" | "Strict";

export type ResponseFormat = "Json" | "JsonLd";

export type SearchKind =
  | "WebSearch"
  | "HistorySearch"
  | "DocumentSearch"
  | "TagSearch"
  | "LocationSearch"
  | "CustomSearch";

export type ScenarioType =
  | "Unknown"
  | "Web"
  | "StoreApps"
  | "SearchHistory"
  | "PersonalSearchDocuments"
  | "PersonalSearchTags"
  | "Custom";

export type ErrorCode =
  | "None"
  | "ServerError"
  | "InvalidRequest"
  | "RateLimitExceeded"
  | "InvalidAuthorization"
  | "InsufficientAuthorization";

export interface QueryContext {
  _type: string;
  originalQuery: string;
  adultIntent?: boolean;
  alterationOverrideQuery?: string;
  alteredQuery?: string;
  askUserForLocation?: boolean;
  isTransactional?: boolean;
}

export interface SearchAction {
  _type?: string;
  displayText?: string;
  query?: string;
  searchKind?: SearchKind;
  displayName?: string;
  isTopAction?: boolean;
  serviceUrl?: string;
  url?: string;
}

export interface SuggestionsSuggestionGroup {
  _type: string;
  name: ScenarioType;
  searchSuggestions: SearchAction[];
}

export interface Suggestions {
  _type?: string;
  id?: string;
  queryContext?: QueryContext;
  suggestionGroups: SuggestionsSuggestionGroup[];
  readLink?: string;
  webSearchUrl?: string;
}

export interface ErrorModel {
  _type: string;
  code: ErrorCode;
  message: string;
  moreDetails?: string;
  parameter?: string;
  value?: string;
}

export interface ErrorResponse {
  _type?: string;
  id?: string;
  errors: ErrorModel[];
}

export interface AutoSuggestParams {
  /** Value sent in the `Ocp-Apim-Subscription-Key` header. */
  subscriptionKey: string;
  /** The user's search term (`q`, required). */
  q: string;
  /** 2-character country code; mutually exclusive with `mkt`. */
  cc?: string;
  /** Market where the results come from; mutually exclusive with `cc`. */
  mkt?: string;
  /** Filter suggestions for adult content. */
  safeSearch?: SafeSearch;
  /** UI language as an ISO 639-1 code; mutually exclusive with `Accept-Language`. */
  setLang?: string;
  /** Media type of the response body. */
  responseFormat?: ResponseFormat[];
  /** Media type accepted by the service (`Accept` header). */
  accept?: string;
  /** Comma delimited language preference list (`Accept-Language` header). */
  acceptLanguage?: string;
  /** `no-cache` to bypass cached content (`Pragma` header). */
  pragma?: string;
  /** Originating user agent (`User-Agent` header). */
  userAgent?: string;
  /** Stable Bing generated client id (`X-MSEdge-ClientID` header). */
  clientId?: string;
  /** Client device IPv4/IPv6 address (`X-MSEdge-ClientIP` header). */
  clientIp?: string;
  /** Semicolon delimited `key:value` location hints (`X-Search-Location` header). */
  location?: string;
  /** Activation flag for swagger compliance (`X-BingApis-SDK` header, defaults to `true`). */
  bingApisSdk?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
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
  { method: "GET", path: "/Suggestions", operationId: "AutoSuggest" },
];

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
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

export class AutoSuggestClient {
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    extraHeaders: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        if (value !== undefined && value !== "") {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

  /** Get search term suggestions for a root text (GET /Suggestions). */
  async autoSuggest(params: AutoSuggestParams): Promise<Suggestions> {
    if (!params.subscriptionKey) {
      throw new Error("subscriptionKey is required");
    }
    if (!params.q) {
      throw new Error("q is required");
    }
    const responseFormat =
      params.responseFormat && params.responseFormat.length > 0
        ? params.responseFormat.join(",")
        : undefined;
    return this.request<Suggestions>(
      "GET",
      "/Suggestions",
      {
        cc: params.cc,
        mkt: params.mkt,
        q: params.q,
        safeSearch: params.safeSearch,
        setLang: params.setLang,
        ResponseFormat: responseFormat,
      },
      {
        "Ocp-Apim-Subscription-Key": params.subscriptionKey,
        "X-BingApis-SDK": params.bingApisSdk ?? "true",
        Accept: params.accept,
        "Accept-Language": params.acceptLanguage,
        Pragma: params.pragma,
        "User-Agent": params.userAgent,
        "X-MSEdge-ClientID": params.clientId,
        "X-MSEdge-ClientIP": params.clientIp,
        "X-Search-Location": params.location,
      }
    );
  }
}

export function createClient(options: ClientOptions = {}): AutoSuggestClient {
  return new AutoSuggestClient(options);
}
