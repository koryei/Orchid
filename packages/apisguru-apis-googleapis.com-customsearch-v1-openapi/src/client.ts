/**
 * Zero-dependency TypeScript SDK for the Google Custom Search API v1
 * (`apisguru-apis-googleapis.com-customsearch-v1-openapi`).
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
  { method: "GET", path: "/customsearch/v1", operationId: "search.cse.list" },
  { method: "GET", path: "/customsearch/v1/siterestrict", operationId: "search.cse.siterestrict.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Image colour filter values accepted by `imgColorType`. */
export type ImgColorType = "imgColorTypeUndefined" | "mono" | "gray" | "color" | "trans";

/** Dominant image colour values accepted by `imgDominantColor`. */
export type ImgDominantColor =
  | "imgDominantColorUndefined"
  | "black"
  | "blue"
  | "brown"
  | "gray"
  | "green"
  | "orange"
  | "pink"
  | "purple"
  | "red"
  | "teal"
  | "white"
  | "yellow";

/** Image size values accepted by `imgSize`. */
export type ImgSize =
  | "imgSizeUndefined"
  | "HUGE"
  | "ICON"
  | "LARGE"
  | "MEDIUM"
  | "SMALL"
  | "XLARGE"
  | "XXLARGE";

/** Image kind values accepted by `imgType`. */
export type ImgType =
  | "imgTypeUndefined"
  | "clipart"
  | "face"
  | "lineart"
  | "stock"
  | "photo"
  | "animated";

/** SafeSearch values accepted by `safe`. */
export type SafeSearch = "safeUndefined" | "active" | "high" | "medium" | "off";

/** Search type values accepted by `searchType`. */
export type SearchType = "searchTypeUndefined" | "image";

/** Site filter values accepted by `siteSearchFilter`. */
export type SiteSearchFilter = "siteSearchFilterUndefined" | "e" | "i";

/** Query parameters shared by both search operations. */
export interface CseSearchParams {
  /** Enables or disables Simplified and Traditional Chinese Search. */
  readonly c2coff?: string;
  /** Restricts results to documents originating in a particular country. */
  readonly cr?: string;
  /** The Programmable Search Engine ID to use for this request. */
  readonly cx?: string;
  /** Restricts results to URLs based on date (`d[n]`, `w[n]`, `m[n]`, `y[n]`). */
  readonly dateRestrict?: string;
  /** A phrase all documents in the results must contain. */
  readonly exactTerms?: string;
  /** A word or phrase that must not appear in the results. */
  readonly excludeTerms?: string;
  /** Restricts results to files of a specified extension. */
  readonly fileType?: string;
  /** Turns the duplicate content filter on (`1`) or off (`0`). */
  readonly filter?: string;
  /** Geolocation of the end user as a two-letter country code. */
  readonly gl?: string;
  /** Deprecated local Google domain used for the search. */
  readonly googlehost?: string;
  /** Ending value for an inclusive search range. */
  readonly highRange?: string;
  /** User interface language. */
  readonly hl?: string;
  /** Query terms appended to the query with a logical AND. */
  readonly hq?: string;
  /** Restricts images to a colour type. */
  readonly imgColorType?: ImgColorType;
  /** Restricts images to a dominant colour. */
  readonly imgDominantColor?: ImgDominantColor;
  /** Restricts images to a size. */
  readonly imgSize?: ImgSize;
  /** Restricts images to a type. */
  readonly imgType?: ImgType;
  /** All results must contain a link to this URL. */
  readonly linkSite?: string;
  /** Starting value for an inclusive search range. */
  readonly lowRange?: string;
  /** Restricts documents to a language (for example `lang_ja`). */
  readonly lr?: string;
  /** Number of search results to return (1-10). */
  readonly num?: number;
  /** Additional search terms; a document must contain at least one. */
  readonly orTerms?: string;
  /** The search query. */
  readonly q?: string;
  /** Deprecated related-site filter. */
  readonly relatedSite?: string;
  /** Filters based on licensing. */
  readonly rights?: string;
  /** Search safety level. */
  readonly safe?: SafeSearch;
  /** Search type, `image` for a custom image search. */
  readonly searchType?: SearchType;
  /** Site to always include or exclude (see `siteSearchFilter`). */
  readonly siteSearch?: string;
  /** Includes (`i`) or excludes (`e`) results from `siteSearch`. */
  readonly siteSearchFilter?: SiteSearchFilter;
  /** Sort expression applied to the results. */
  readonly sort?: string;
  /** Index of the first result to return. */
  readonly start?: number;
}

/** Google JSON API envelope parameters accepted by every operation. */
export interface GoogleGlobalParams {
  /** V1 error format, `1` or `2` (`$.xgafv`). */
  readonly xgafv?: string;
  /** OAuth access token (`access_token`). */
  readonly accessToken?: string;
  /** Data format for the response: `json`, `media` or `proto`. */
  readonly alt?: string;
  /** JSONP callback name. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key identifying the project. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  readonly oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  readonly prettyPrint?: boolean;
  /** Arbitrary quota identifier (max 40 characters). */
  readonly quotaUser?: string;
  /** Upload protocol for media requests (`upload_protocol`). */
  readonly uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  readonly uploadType?: string;
}

/** Promotion result block object. */
export interface PromotionBlock {
  readonly htmlTitle?: string;
  readonly link?: string;
  readonly title?: string;
  readonly url?: string;
}

/** Image belonging to a promotion. */
export interface PromotionImage {
  readonly height?: number;
  readonly source?: string;
  readonly width?: number;
}

/** Promotion result. */
export interface Promotion {
  readonly bodyLines?: readonly PromotionBlock[];
  readonly displayLink?: string;
  readonly htmlTitle?: string;
  readonly image?: PromotionImage;
  readonly link?: string;
  readonly title?: string;
}

/** Image belonging to a custom search result. */
export interface ResultImage {
  readonly byteSize?: number;
  readonly contextLink?: string;
  readonly height?: number;
  readonly thumbnailHeight?: number;
  readonly thumbnailLink?: string;
  readonly thumbnailWidth?: number;
  readonly width?: number;
}

/** Refinement label associated with a custom search result. */
export interface ResultLabel {
  readonly displayName?: string;
  readonly label_with_op?: string;
  readonly name?: string;
}

/** A custom search result. */
export interface CseResult {
  readonly cacheId?: string;
  readonly displayLink?: string;
  readonly fileFormat?: string;
  readonly formattedUrl?: string;
  readonly htmlFormattedUrl?: string;
  readonly htmlSnippet?: string;
  readonly htmlTitle?: string;
  readonly image?: ResultImage;
  readonly kind?: string;
  readonly labels?: readonly ResultLabel[];
  readonly link?: string;
  readonly mime?: string;
  readonly pagemap?: Readonly<Record<string, unknown>>;
  readonly snippet?: string;
  readonly title?: string;
}

/** Custom search request metadata. */
export interface SearchQueryMetadata {
  readonly count?: number;
  readonly cr?: string;
  readonly cx?: string;
  readonly dateRestrict?: string;
  readonly disableCnTwTranslation?: string;
  readonly exactTerms?: string;
  readonly excludeTerms?: string;
  readonly fileType?: string;
  readonly filter?: string;
  readonly gl?: string;
  readonly googleHost?: string;
  readonly highRange?: string;
  readonly hl?: string;
  readonly hq?: string;
  readonly imgColorType?: string;
  readonly imgDominantColor?: string;
  readonly imgSize?: string;
  readonly imgType?: string;
  readonly inputEncoding?: string;
  readonly language?: string;
  readonly linkSite?: string;
  readonly lowRange?: string;
  readonly orTerms?: string;
  readonly outputEncoding?: string;
  readonly relatedSite?: string;
  readonly rights?: string;
  readonly safe?: string;
  readonly searchTerms?: string;
  readonly searchType?: string;
  readonly siteSearch?: string;
  readonly siteSearchFilter?: string;
  readonly sort?: string;
  readonly startIndex?: number;
  readonly startPage?: number;
  readonly title?: string;
  readonly totalResults?: string;
}

/** Query metadata for the previous, current and next pages of results. */
export interface SearchQueries {
  readonly nextPage?: readonly SearchQueryMetadata[];
  readonly previousPage?: readonly SearchQueryMetadata[];
  readonly request?: readonly SearchQueryMetadata[];
}

/** Metadata about a search operation. */
export interface SearchInformation {
  readonly formattedSearchTime?: string;
  readonly formattedTotalResults?: string;
  readonly searchTime?: number;
  readonly totalResults?: string;
}

/** Spell correction information for a query. */
export interface Spelling {
  readonly correctedQuery?: string;
  readonly htmlCorrectedQuery?: string;
}

/** OpenSearch template and URL. */
export interface OpenSearchUrl {
  readonly template?: string;
  readonly type?: string;
}

/** Response to a custom search request. */
export interface Search {
  readonly context?: Readonly<Record<string, unknown>>;
  readonly items?: readonly CseResult[];
  readonly kind?: string;
  readonly promotions?: readonly Promotion[];
  readonly queries?: SearchQueries;
  readonly searchInformation?: SearchInformation;
  readonly spelling?: Spelling;
  readonly url?: OpenSearchUrl;
}

/** Constructor options for {@link CustomSearchClient}. */
export interface ClientOptions extends GoogleGlobalParams {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://customsearch.googleapis.com";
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

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

/** Map the camelCase global options onto their wire names. */
function globalQuery(globals: GoogleGlobalParams): Record<string, QueryValue> {
  return {
    "$.xgafv": globals.xgafv,
    access_token: globals.accessToken,
    alt: globals.alt,
    callback: globals.callback,
    fields: globals.fields,
    key: globals.key,
    oauth_token: globals.oauthToken,
    prettyPrint: globals.prettyPrint,
    quotaUser: globals.quotaUser,
    upload_protocol: globals.uploadProtocol,
    uploadType: globals.uploadType,
  };
}

function validateSearchParams(params: CseSearchParams): void {
  if (
    params.num !== undefined &&
    (!Number.isInteger(params.num) || params.num < 1 || params.num > 10)
  ) {
    throw new Error(`num must be an integer between 1 and 10 (got ${params.num})`);
  }
  if (params.start !== undefined && (!Number.isInteger(params.start) || params.start < 1)) {
    throw new Error(`start must be a positive integer (got ${params.start})`);
  }
}

/**
 * Typed client for the Google Custom Search API v1.
 *
 * @example
 * const client = new CustomSearchClient({ key: "api-key" });
 * const results = await client.search({ cx: "engine-id", q: "orchid" });
 */
export class CustomSearchClient {
  readonly baseUrl: string;
  private readonly globals: GoogleGlobalParams;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const { baseUrl, headers, timeoutMs, maxRetries, baseDelayMs, fetch, ...globals } = options;
    this.baseUrl = baseUrl ?? DEFAULT_BASE_URL;
    this.globals = globals;
    this.headers = headers ?? {};
    this.timeoutMs = timeoutMs ?? 15_000;
    this.maxRetries = maxRetries ?? 2;
    this.baseDelayMs = baseDelayMs ?? 50;
    this.fetchFn = fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /customsearch/v1` — searches over a website or collection of websites. */
  async search(params: CseSearchParams = {}, options: RequestOptions = {}): Promise<Search> {
    validateSearchParams(params);
    return this.request<Search>("/customsearch/v1", { ...globalQuery(this.globals), ...params }, options);
  }

  /** `GET /customsearch/v1/siterestrict` — like `search` but restricted to a small set of URL patterns. */
  async searchSiteRestricted(
    params: CseSearchParams = {},
    options: RequestOptions = {}
  ): Promise<Search> {
    validateSearchParams(params);
    return this.request<Search>(
      "/customsearch/v1/siterestrict",
      { ...globalQuery(this.globals), ...params },
      options
    );
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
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
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CustomSearchClient(options)`. */
export function createClient(options: ClientOptions = {}): CustomSearchClient {
  return new CustomSearchClient(options);
}
