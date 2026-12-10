/**
 * Zero-dependency TypeScript SDK for the Rotten Tomatoes API
 * (`apisguru-apis-rottentomatoes.com-1.0-swagger`).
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
  { method: "GET", path: "/lists.json", operationId: "ListsDirectoryTopLevelLists" },
  { method: "GET", path: "/lists/dvds.json", operationId: "DVDListsDirectoryTopLevelLists" },
  { method: "GET", path: "/lists/dvds/current_releases.json", operationId: "CurrentReleaseDVDsDVDLists" },
  { method: "GET", path: "/lists/dvds/new_releases.json", operationId: "NewReleaseDVDsDVDLists" },
  { method: "GET", path: "/lists/dvds/top_rentals.json", operationId: "TopRentalsDVDLists" },
  { method: "GET", path: "/lists/dvds/upcoming.json", operationId: "UpcomingDVDsDVDLists" },
  { method: "GET", path: "/lists/movies.json", operationId: "MovieListsDirectoryTopLevelLists" },
  { method: "GET", path: "/lists/movies/box_office.json", operationId: "BoxOfficeMovieLists" },
  { method: "GET", path: "/lists/movies/in_theaters.json", operationId: "InTheatersMovieLists" },
  { method: "GET", path: "/lists/movies/opening.json", operationId: "OpeningMoviesMovieLists" },
  { method: "GET", path: "/lists/movies/upcoming.json", operationId: "UpcomingMoviesMovieLists" },
  { method: "GET", path: "/movie_alias.json", operationId: "MoviesAliasDetailedInfo" },
  { method: "GET", path: "/movies.json", operationId: "MoviesSearchSearch" },
  { method: "GET", path: "/movies/{id}.json", operationId: "MoviesInfoDetailedInfo" },
  { method: "GET", path: "/movies/{id}/cast.json", operationId: "CastInfoDetailedInfo" },
  { method: "GET", path: "/movies/{id}/clips.json", operationId: "MovieClipsDetailedInfo" },
  { method: "GET", path: "/movies/{id}/reviews.json", operationId: "MoviesReviewsDetailedInfo" },
  { method: "GET", path: "/movies/{id}/similar.json", operationId: "MoviesSimilarDetailedInfo" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Pagination and localization parameters shared by list endpoints. */
export interface PagedParams {
  /** Amount of entries to show per page (API default `16`). */
  page_limit?: string;
  /** Selected page (API default `1`). */
  page?: string;
  /** ISO 3166-1 alpha-2 country code, defaults to US data. */
  country?: string;
}

/** Parameters for `GET /lists/dvds/top_rentals.json`. */
export interface TopRentalsParams {
  /** Limits the number of top rentals returned (API default `10`). */
  limit?: string;
  /** ISO 3166-1 alpha-2 country code, defaults to US data. */
  country?: string;
}

/** Parameters for `GET /lists/movies/box_office.json`. */
export interface BoxOfficeParams {
  /** Limits the number of movies returned (API default `16`). */
  limit?: string;
  /** ISO 3166-1 alpha-2 country code, defaults to US data. */
  country?: string;
}

/** Parameters for `GET /lists/movies/opening.json`. */
export interface OpeningMoviesParams {
  /** Limits the number of opening movies returned (API default `16`). */
  limit?: string;
  /** ISO 3166-1 alpha-2 country code, defaults to US data. */
  country?: string;
}

/** Parameters for `GET /movie_alias.json`. */
export interface MovieAliasParams {
  /** Movie ID (API default `0031381`). */
  id?: string;
  /** Alias type, only `imdb` is supported at this time (API default `imdb`). */
  type?: string;
}

/** Parameters for `GET /movies.json`. */
export interface MovieSearchParams {
  /** Plain text search query, URI encoded automatically. */
  q?: string;
  /** Amount of search results per page (API default `10`). */
  page_limit?: string;
  /** Selected page of search results (API default `1`). */
  page?: string;
}

/** Parameters for `GET /movies/{id}/reviews.json`. */
export interface MovieReviewsParams {
  /** Review type: `all`, `top_critic` or `dvd` (API default `top_critic`). */
  review_type?: string;
  /** Number of reviews per page (API default `20`). */
  page_limit?: string;
  /** Selected page of reviews (API default `1`). */
  page?: string;
  /** ISO 3166-1 alpha-2 country code, defaults to US data. */
  country?: string;
}

/** Parameters for `GET /movies/{id}/similar.json`. */
export interface SimilarMoviesParams {
  /** Limit the number of similar movies to show (API default `5`). */
  limit?: string;
}

/** Constructor options for {@link RottenTomatoesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `apikey` query parameter. */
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

const DEFAULT_BASE_URL = "http://api.rottentomatoes.com/api/public/v1.0";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Rotten Tomatoes API.
 *
 * @example
 * const client = new RottenTomatoesClient({ apiKey: process.env.API_KEY });
 * const movie = await client.getMovie("770672122");
 */
export class RottenTomatoesClient {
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("apikey")) {
      url.searchParams.set("apikey", this.apiKey);
    }
    return url;
  }

  /** `GET /lists.json` — directory of the top level movie and DVD lists. */
  getLists(options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists.json", {}, options);
  }

  /** `GET /lists/dvds.json` — directory of the top level DVD lists. */
  getDvdLists(options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/dvds.json", {}, options);
  }

  /** `GET /lists/dvds/current_releases.json` — current DVD releases. */
  getCurrentReleaseDvds(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/dvds/current_releases.json", { ...params }, options);
  }

  /** `GET /lists/dvds/new_releases.json` — new DVD releases. */
  getNewReleaseDvds(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/dvds/new_releases.json", { ...params }, options);
  }

  /** `GET /lists/dvds/top_rentals.json` — top DVD rentals. */
  getTopRentalDvds(params: TopRentalsParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/dvds/top_rentals.json", { ...params }, options);
  }

  /** `GET /lists/dvds/upcoming.json` — upcoming DVD releases. */
  getUpcomingDvds(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/dvds/upcoming.json", { ...params }, options);
  }

  /** `GET /lists/movies.json` — directory of the top level movie lists. */
  getMovieLists(options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/movies.json", {}, options);
  }

  /** `GET /lists/movies/box_office.json` — current box office movies. */
  getBoxOfficeMovies(params: BoxOfficeParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/movies/box_office.json", { ...params }, options);
  }

  /** `GET /lists/movies/in_theaters.json` — movies currently in theaters. */
  getInTheatersMovies(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/movies/in_theaters.json", { ...params }, options);
  }

  /** `GET /lists/movies/opening.json` — opening movies. */
  getOpeningMovies(params: OpeningMoviesParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/movies/opening.json", { ...params }, options);
  }

  /** `GET /lists/movies/upcoming.json` — upcoming movies. */
  getUpcomingMovies(params: PagedParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/lists/movies/upcoming.json", { ...params }, options);
  }

  /** `GET /movie_alias.json` — resolve an external id (e.g. IMDb) to a Rotten Tomatoes movie. */
  getMovieAlias(params: MovieAliasParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/movie_alias.json", { ...params }, options);
  }

  /** `GET /movies.json` — plain text movie search. */
  searchMovies(params: MovieSearchParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/movies.json", { ...params }, options);
  }

  /** `GET /movies/{id}.json` — detailed movie information. */
  getMovie(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/movies/{id}.json", {}, options, { id });
  }

  /** `GET /movies/{id}/cast.json` — cast information for a movie. */
  getMovieCast(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/movies/{id}/cast.json", {}, options, { id });
  }

  /** `GET /movies/{id}/clips.json` — clips for a movie. */
  getMovieClips(id: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.get<JsonValue>("/movies/{id}/clips.json", {}, options, { id });
  }

  /** `GET /movies/{id}/reviews.json` — reviews for a movie. */
  getMovieReviews(
    id: string,
    params: MovieReviewsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.get<JsonValue>("/movies/{id}/reviews.json", { ...params }, options, { id });
  }

  /** `GET /movies/{id}/similar.json` — similar movies. */
  getSimilarMovies(
    id: string,
    params: SimilarMoviesParams = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.get<JsonValue>("/movies/{id}/similar.json", { ...params }, options, { id });
  }

  private get<T>(
    template: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    pathParams: Record<string, string> = {}
  ): Promise<T> {
    return this.request<T>("GET", fillPath(template, pathParams), query, options);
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

/** Convenience factory mirroring `new RottenTomatoesClient(options)`. */
export function createClient(options: ClientOptions = {}): RottenTomatoesClient {
  return new RottenTomatoesClient(options);
}
