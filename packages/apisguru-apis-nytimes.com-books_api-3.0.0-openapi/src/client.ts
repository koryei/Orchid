/**
 * Zero-dependency TypeScript SDK for the New York Times Books API
 * (`apisguru-apis-nytimes.com-books_api-3.0.0-openapi`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/lists.{format}", operationId: "GET_lists-format" },
  {
    method: "GET",
    path: "/lists/best-sellers/history.json",
    operationId: "GET_lists-best-sellers-history-json",
  },
  { method: "GET", path: "/lists/names.{format}", operationId: "GET_lists-names-format" },
  { method: "GET", path: "/lists/overview.{format}", operationId: "GET_lists-overview-format" },
  { method: "GET", path: "/lists/{date}/{list}.json", operationId: "GET_lists-date-list-json" },
  { method: "GET", path: "/reviews.{format}", operationId: "GET_reviews-format" },
];

/** Response format accepted by the `{format}` path parameter. */
export type ResponseFormat = "json" | "jsonp";

/** Sort direction accepted by the `sort-order` query parameter. */
export type SortOrder = "ASC" | "DESC";

/** One ISBN pair attached to a book. */
export interface IsbnPair {
  readonly isbn10?: string;
  readonly isbn13?: string;
}

/** Review links attached to a best-seller entry. */
export interface ReviewLinks {
  readonly article_chapter_link?: string;
  readonly book_review_link?: string;
  readonly first_chapter_link?: string;
  readonly sunday_review_link?: string;
}

/** A best seller on a single list. */
export interface BestSellerListItem {
  readonly amazon_product_url?: string;
  readonly asterisk?: number;
  readonly bestsellers_date?: string;
  readonly book_details?: readonly BookDetail[];
  readonly dagger?: number;
  readonly display_name?: string;
  readonly isbns?: readonly IsbnPair[];
  readonly list_name?: string;
  readonly published_date?: string;
  readonly rank?: number;
  readonly rank_last_week?: number;
  readonly reviews?: readonly ReviewLinks[];
  readonly weeks_on_list?: number;
}

/** A single edition of a best seller. */
export interface BookDetail {
  readonly age_group?: string;
  readonly author?: string;
  readonly contributor?: string;
  readonly contributor_note?: string;
  readonly description?: string;
  readonly price?: number;
  readonly primary_isbn10?: string;
  readonly primary_isbn13?: string;
  readonly publisher?: string;
  readonly title?: string;
}

/** One rank snapshot in a best-seller history entry. */
export interface RankHistoryEntry {
  readonly asterisk?: number;
  readonly bestsellers_date?: string;
  readonly dagger?: number;
  readonly display_name?: string;
  readonly list_name?: string;
  readonly primary_isbn10?: string;
  readonly primary_isbn13?: string;
  readonly published_date?: string;
  readonly rank?: number;
  readonly ranks_last_week?: number | null;
  readonly weeks_on_list?: number;
}

/** A best seller with its full ranking history. */
export interface BestSellerHistoryItem {
  readonly age_group?: string;
  readonly author?: string;
  readonly contributor?: string;
  readonly contributor_note?: string;
  readonly description?: string;
  readonly isbns?: readonly IsbnPair[];
  readonly price?: number;
  readonly publisher?: string;
  readonly ranks_history?: readonly RankHistoryEntry[];
  readonly reviews?: readonly ReviewLinks[];
  readonly title?: string;
}

/** A published best-seller list name. */
export interface ListNameItem {
  readonly display_name?: string;
  readonly list_name?: string;
  readonly list_name_encoded?: string;
  readonly newest_published_date?: string;
  readonly oldest_published_date?: string;
  readonly updated?: string;
}

/** A book inside the overview payload. */
export interface OverviewBook {
  readonly age_group?: string;
  readonly author?: string;
  readonly contributor?: string;
  readonly contributor_note?: string;
  readonly created_date?: string;
  readonly description?: string;
  readonly price?: number;
  readonly primary_isbn10?: string;
  readonly primary_isbn13?: string;
  readonly publisher?: string;
  readonly rank?: number;
  readonly title?: string;
  readonly updated_date?: string;
}

/** One list inside the overview payload. */
export interface OverviewList {
  readonly books?: readonly OverviewBook[];
  readonly display_name?: string;
  readonly list_id?: number;
  readonly list_image?: string;
  readonly list_name?: string;
  readonly updated?: string;
}

/** `results` of `GET /lists/overview.{format}`. */
export interface OverviewResult {
  readonly bestsellers_date?: string;
  readonly lists?: readonly OverviewList[];
  readonly published_date?: string;
}

/** A book on a dated list. */
export interface DatedListBook {
  readonly age_group?: string;
  readonly amazon_product_url?: string;
  readonly article_chapter_link?: string;
  readonly asterisk?: number;
  readonly author?: string;
  readonly book_image?: string;
  readonly book_review_link?: string;
  readonly contributor?: string;
  readonly contributor_note?: string;
  readonly dagger?: number;
  readonly description?: string;
  readonly first_chapter_link?: string;
  readonly isbns?: readonly IsbnPair[];
  readonly price?: number;
  readonly primary_isbn10?: string;
  readonly primary_isbn13?: string;
  readonly publisher?: string;
  readonly rank?: number;
  readonly rank_last_week?: number;
  readonly sunday_review_link?: string;
  readonly title?: string;
  readonly weeks_on_list?: number;
}

/** `results` of `GET /lists/{date}/{list}.json`. */
export interface DatedListResult {
  readonly bestsellers_date?: string;
  readonly books?: readonly DatedListBook[];
  readonly corrections?: readonly Record<string, never>[];
  readonly display_name?: string;
  readonly list_name?: string;
  readonly normal_list_ends_at?: number;
  readonly published_date?: string;
  readonly updated?: string;
}

/** A book review entry. */
export interface ReviewItem {
  readonly book_author?: string;
  readonly book_title?: string;
  readonly byline?: string;
  readonly isbn13?: readonly string[];
  readonly publication_dt?: string;
  readonly summary?: string;
  readonly url?: string;
}

/** Envelope shared by every Books API response. */
export interface ApiResponse<TResult> {
  readonly copyright?: string;
  readonly status?: string;
  readonly num_results?: number;
  readonly last_modified?: string;
  readonly results?: TResult;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link BooksClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `api-key` query parameter. */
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

/** Parameters of `GET /lists.{format}`. */
export interface BestSellerListParams {
  readonly format: ResponseFormat;
  readonly list?: string;
  readonly weeksOnList?: number;
  readonly bestsellersDate?: string;
  readonly date?: string;
  readonly isbn?: string;
  readonly publishedDate?: string;
  readonly rank?: number;
  readonly rankLastWeek?: number;
  readonly offset?: number;
  readonly sortOrder?: SortOrder;
}

/** Parameters of `GET /lists/best-sellers/history.json`. */
export interface BestSellerHistoryParams {
  readonly ageGroup?: string;
  readonly author?: string;
  readonly contributor?: string;
  readonly isbn?: string;
  readonly price?: string;
  readonly publisher?: string;
  readonly title?: string;
}

/** Parameters of `GET /lists/names.{format}`. */
export interface ListNamesParams {
  readonly format: ResponseFormat;
  readonly apiKey?: string;
  readonly signal?: AbortSignal;
}

/** Parameters of `GET /lists/overview.{format}`. */
export interface OverviewParams {
  readonly format: ResponseFormat;
  readonly publishedDate?: string;
  readonly apiKey?: string;
}

/** Parameters of `GET /lists/{date}/{list}.json`. */
export interface DatedListParams {
  readonly date: string;
  readonly list: string;
  readonly isbn?: number;
  readonly listName?: string;
  readonly publishedDate?: string;
  readonly bestsellersDate?: string;
  readonly weeksOnList?: number;
  readonly rank?: string;
  readonly rankLastWeek?: number;
  readonly offset?: number;
  readonly sortOrder?: SortOrder;
}

/** Parameters of `GET /reviews.{format}`. */
export interface ReviewsParams {
  readonly format: ResponseFormat;
  readonly isbn?: number;
  readonly title?: string;
  readonly author?: string;
  readonly apiKey?: string;
}

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/books/v3";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_PARAM = /\{([a-zA-Z0-9_]+)\}/g;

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

/** Substitute `{name}` placeholders with URL-encoded parameter values. */
export function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(PATH_PARAM, (match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the New York Times Books API.
 *
 * @example
 * const client = new BooksClient({ apiKey: process.env.NYT_API_KEY });
 * const names = await client.getListNames({ format: "json" });
 */
export class BooksClient {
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
    const unresolved = new RegExp(PATH_PARAM.source).exec(path);
    if (unresolved) {
      throw new Error(`Missing path parameter: ${unresolved[1] ?? "unknown"}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(compact(query ?? {}))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /lists.{format}` — a best-seller list. */
  async getBestSellerList(
    params: BestSellerListParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly BestSellerListItem[]>> {
    return this.request<ApiResponse<readonly BestSellerListItem[]>>(
      "/lists.{format}",
      { format: params.format },
      {
        list: params.list,
        "weeks-on-list": params.weeksOnList,
        "bestsellers-date": params.bestsellersDate,
        date: params.date,
        isbn: params.isbn,
        "published-date": params.publishedDate,
        rank: params.rank,
        "rank-last-week": params.rankLastWeek,
        offset: params.offset,
        "sort-order": params.sortOrder,
        "api-key": this.apiKey,
      },
      options
    );
  }

  /** `GET /lists/best-sellers/history.json` — historical best sellers. */
  async getBestSellerHistory(
    params: BestSellerHistoryParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly BestSellerHistoryItem[]>> {
    return this.request<ApiResponse<readonly BestSellerHistoryItem[]>>(
      "/lists/best-sellers/history.json",
      {},
      {
        "age-group": params.ageGroup,
        author: params.author,
        contributor: params.contributor,
        isbn: params.isbn,
        price: params.price,
        publisher: params.publisher,
        title: params.title,
        "api-key": this.apiKey,
      },
      options
    );
  }

  /** `GET /lists/names.{format}` — every published list name. */
  async getListNames(
    params: ListNamesParams = { format: "json" },
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly ListNameItem[]>> {
    return this.request<ApiResponse<readonly ListNameItem[]>>(
      "/lists/names.{format}",
      { format: params.format },
      { "api-key": params.apiKey ?? this.apiKey },
      { signal: params.signal ?? options.signal }
    );
  }

  /** `GET /lists/overview.{format}` — the current week's overview. */
  async getOverview(
    params: OverviewParams = { format: "json" },
    options: RequestOptions = {}
  ): Promise<ApiResponse<OverviewResult>> {
    return this.request<ApiResponse<OverviewResult>>(
      "/lists/overview.{format}",
      { format: params.format },
      { published_date: params.publishedDate, "api-key": params.apiKey ?? this.apiKey },
      options
    );
  }

  /** `GET /lists/{date}/{list}.json` — one list published on a given date. */
  async getListByDate(
    params: DatedListParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<DatedListResult>> {
    return this.request<ApiResponse<DatedListResult>>(
      "/lists/{date}/{list}.json",
      { date: params.date, list: params.list },
      {
        isbn: params.isbn,
        "list-name": params.listName,
        "published-date": params.publishedDate,
        "bestsellers-date": params.bestsellersDate,
        "weeks-on-list": params.weeksOnList,
        rank: params.rank,
        "rank-last-week": params.rankLastWeek,
        offset: params.offset,
        "sort-order": params.sortOrder,
        "api-key": this.apiKey,
      },
      options
    );
  }

  /** `GET /reviews.{format}` — book reviews by ISBN, title or author. */
  async getReviews(
    params: ReviewsParams = { format: "json" },
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly ReviewItem[]>> {
    return this.request<ApiResponse<readonly ReviewItem[]>>(
      "/reviews.{format}",
      { format: params.format },
      {
        isbn: params.isbn,
        title: params.title,
        author: params.author,
        "api-key": params.apiKey ?? this.apiKey,
      },
      options
    );
  }

  private async request<T>(
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
    throw new Error(`Request failed: GET ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new BooksClient(options)`. */
export function createClient(options: ClientOptions = {}): BooksClient {
  return new BooksClient(options);
}
