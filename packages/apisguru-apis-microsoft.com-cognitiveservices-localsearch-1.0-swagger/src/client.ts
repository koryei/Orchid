/**
 * Zero-dependency TypeScript SDK for the Microsoft Local Search API
 * (`apisguru-apis-microsoft.com-cognitiveservices-localsearch-1.0-swagger`).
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
  { method: "GET", path: "/v7.0/localbusinesses/search", operationId: "Local_Search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Media type requested for the response body. */
export type ResponseFormat = "Json" | "JsonLd";

/** Adult content filter applied to the response. */
export type SafeSearch = "Off" | "Moderate" | "Strict";

/** A geo coordinate pair returned for a local entity. */
export interface GeoCoordinates {
  readonly latitude: number;
  readonly longitude: number;
  readonly elevation?: number;
}

/** Postal address of a local entity. */
export interface PostalAddress {
  readonly streetAddress?: string;
  readonly addressLocality?: string;
  readonly addressRegion?: string;
  readonly postalCode?: string;
  readonly addressCountry?: string;
  readonly neighborhood?: string;
  readonly text?: string;
}

/** Presentation hints describing an entity's type. */
export interface EntityPresentationInfo {
  readonly entityScenario?: string;
  readonly entityTypeHints?: readonly string[];
  readonly entityTypeDisplayHint?: string;
}

/** A local business returned inside `places.value`. */
export interface LocalBusiness {
  readonly id?: string;
  readonly name?: string;
  readonly url?: string;
  readonly telephone?: string;
  readonly address?: PostalAddress;
  readonly geo?: GeoCoordinates;
  readonly routablePoint?: GeoCoordinates;
  readonly entityPresentationInfo?: EntityPresentationInfo;
}

/** Query context echoed back by the search service. */
export interface QueryContext {
  readonly originalQuery: string;
  readonly alteredQuery?: string;
  readonly alterationDisplayQuery?: string;
  readonly alterationOverrideQuery?: string;
  readonly adultIntent?: boolean;
  readonly askUserForLocation?: boolean;
  readonly isTransactional?: boolean;
}

/** The collection of local entities that matched the query. */
export interface PlacesAnswer {
  readonly value: readonly LocalBusiness[];
  readonly totalEstimatedMatches?: number;
  readonly isFamilyFriendly?: boolean;
  readonly queryContext?: QueryContext;
}

/** Top-level successful search payload. */
export interface SearchResponse {
  readonly places?: PlacesAnswer;
  readonly queryContext?: QueryContext;
  readonly searchResultsConfidenceScore?: number;
}

/** A single error entry inside an error response. */
export interface SearchError {
  readonly code: string;
  readonly message: string;
  readonly subCode?: string;
  readonly parameter?: string;
  readonly value?: string;
  readonly moreDetails?: string;
}

/** Top-level failed-request payload. */
export interface ErrorResponse {
  readonly errors: readonly SearchError[];
}

/** Parameters accepted by {@link OrchidClient.localSearch}. */
export interface LocalSearchParams {
  /** The user's search term (required by the API). */
  q: string;
  /** Activate swagger compliance header; the API only accepts `"true"`. */
  xBingApisSdk?: "true";
  /** A comma-delimited list of languages for user interface strings. */
  acceptLanguage?: string;
  /** `no-cache` prevents Bing from returning cached content. */
  pragma?: string;
  /** The user agent originating the request. */
  userAgent?: string;
  /** Bing client id used for consistent flighting across calls. */
  clientId?: string;
  /** The IPv4 or IPv6 address of the client device. */
  clientIp?: string;
  /** Semicolon-delimited `key:value` pairs describing the client location. */
  location?: string;
  /** Media type for the response body header. */
  accept?: string;
  /** 2-character country code; the API supports only `us`. */
  cc?: string;
  /** Market where the results come from, e.g. `en-us`. */
  mkt?: string;
  /** Comma-delimited business categories such as `EatDrink`. */
  localcategories?: string;
  /** Latitude, longitude and radius in meters, e.g. `47.61503,-122.1719,5000`. */
  localcircularview?: string;
  /** Bounding box in `NW_lat,NW_long,SE_lat,SE_long` form. */
  localmapview?: string;
  /** Preferred number of results to return. */
  count?: string;
  /** First result to return; zero-based, defaults to 0. */
  first?: string;
  /** Response media type: `Json` (default) or `JsonLd`. */
  responseFormat?: ResponseFormat;
  /** Adult content filter, defaults to `Moderate`. */
  safeSearch?: SafeSearch;
  /** ISO 639-1 two letter language code for user interface strings. */
  setLang?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing";
const SUBSCRIPTION_KEY_HEADER = "Ocp-Apim-Subscription-Key";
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
 * Typed client for the Microsoft Local Search API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BING_KEY });
 * const response = await client.localSearch({ q: "restaurants in seattle" });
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

  /**
   * `GET /v7.0/localbusinesses/search` — send a local search query and return
   * results that include local businesses such as restaurants or hotels.
   */
  async localSearch(params: LocalSearchParams, options: RequestOptions = {}): Promise<SearchResponse> {
    if (params.q.trim().length === 0) {
      throw new Error("q is required");
    }
    return this.request<SearchResponse>(
      "GET",
      "/v7.0/localbusinesses/search",
      {
        cc: params.cc,
        mkt: params.mkt,
        q: params.q,
        localcategories: params.localcategories,
        localcircularview: params.localcircularview,
        localmapview: params.localmapview,
        count: params.count,
        first: params.first,
        ResponseFormat: params.responseFormat,
        SafeSearch: params.safeSearch,
        SetLang: params.setLang,
      },
      {
        "X-BingApis-SDK": params.xBingApisSdk ?? "true",
        "Accept-Language": params.acceptLanguage,
        Pragma: params.pragma,
        "User-Agent": params.userAgent,
        "X-MSEdge-ClientID": params.clientId,
        "X-MSEdge-ClientIP": params.clientIp,
        "X-Search-Location": params.location,
        Accept: params.accept,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extraHeaders: Record<string, string | undefined>,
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined && value !== "") {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", headers.get("Accept") ?? "application/json");
        if (this.apiKey !== undefined && !headers.has(SUBSCRIPTION_KEY_HEADER)) {
          headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
