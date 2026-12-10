/**
 * Zero-dependency TypeScript SDK for the EtMDB REST API v1
 * (`apisguru-apis-etmdb.com-1.0.0-openapi`) — the Ethiopian Movie Database.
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
  { method: "GET", path: "/api/v1/cinema-detail/search/{cinema_name}", operationId: "cinema-detail_search_read" },
  { method: "GET", path: "/api/v1/cinema-schedule/search/{movie_title}", operationId: "cinema-schedule_search_read" },
  { method: "GET", path: "/api/v1/cinema-schedule/searchall/{param}", operationId: "cinema-schedule_searchall_read" },
  {
    method: "GET",
    path: "/api/v1/cinema-shedule-showtime/search/{movie_title}",
    operationId: "cinema-shedule-showtime_search_read",
  },
  {
    method: "GET",
    path: "/api/v1/cinema-shedule-showtime/searchall/{param}",
    operationId: "cinema-shedule-showtime_searchall_read",
  },
  { method: "GET", path: "/api/v1/cinema/search/{id}", operationId: "cinema_search_read" },
  { method: "GET", path: "/api/v1/company-credits/search/{movie_title}", operationId: "company-credits_search_read" },
  { method: "GET", path: "/api/v1/company-credits/searchall/{param}", operationId: "company-credits_searchall_read" },
  { method: "GET", path: "/api/v1/company/search/{company_name}", operationId: "company_search_read" },
  {
    method: "GET",
    path: "/api/v1/filmography-type/search/{filmography_description}",
    operationId: "filmography-type_search_read",
  },
  { method: "GET", path: "/api/v1/filmography/search/{movie_title}", operationId: "filmography_search_read" },
  { method: "GET", path: "/api/v1/filmography/searchall/{param}", operationId: "filmography_searchall_read" },
  { method: "GET", path: "/api/v1/genre-type/search/{genre_description}", operationId: "genre-type_search_read" },
  { method: "GET", path: "/api/v1/genre/search/{movie_title}", operationId: "genre_search_read" },
  { method: "GET", path: "/api/v1/genre/searchall/{movie_genre_type}", operationId: "genre_searchall_read" },
  { method: "GET", path: "/api/v1/job/search/{job_title}", operationId: "job_search_read" },
  { method: "GET", path: "/api/v1/job/searchall/{company_name}", operationId: "job_searchall_read" },
  { method: "GET", path: "/api/v1/media/search/{movie_title}", operationId: "media_search_read" },
  { method: "GET", path: "/api/v1/media/searchall/{user}", operationId: "media_searchall_read" },
  { method: "GET", path: "/api/v1/movie-cast/search/{movie_title}", operationId: "movie-cast_search_read" },
  { method: "GET", path: "/api/v1/movie-cast/searchall/{param}", operationId: "movie-cast_searchall_read" },
  { method: "GET", path: "/api/v1/movie/search/{movie_title}", operationId: "movie_search_read" },
  { method: "GET", path: "/api/v1/news/search/{title}", operationId: "news_search_read" },
  { method: "GET", path: "/api/v1/people/search/{user}", operationId: "people_search_read" },
  { method: "GET", path: "/api/v1/showtime/searchall/{param}", operationId: "showtime_searchall_read" },
  { method: "GET", path: "/api/v1/watchlist/search/{movie_title}", operationId: "watchlist_search_read" },
  { method: "GET", path: "/api/v1/watchlist/searchall/{param}", operationId: "watchlist_searchall_read" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by the OpenAPI placeholder name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** OAuth2 access token (bearer) or refresh-token triple accepted by the client. */
export interface TokenSource {
  /** Bearer access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** OAuth2 token endpoint used to exchange a refresh token. */
  tokenUrl?: string;
  /** Refresh token exchanged for a fresh access token when a call returns 401. */
  refreshToken?: string;
  /** OAuth2 client id used by the refresh grant. */
  clientId?: string;
  /** OAuth2 client secret used by the refresh grant. */
  clientSecret?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends TokenSource {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** OAuth2 token response returned by the EtMDB token endpoint. */
export interface TokenResponse {
  access_token: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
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

const DEFAULT_BASE_URL = "https://etmdb.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  // Encode traversal markers and separators so a parameter can never escape its segment.
  return encodeURIComponent(raw).replace(/\./g, "%2E");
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
 * Typed client for the Ethiopian Movie Database REST API.
 *
 * @example
 * const client = new OrchidClient();
 * const movies = await client.movieSearch("love");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private accessToken: string | undefined;
  private refreshToken: string | undefined;
  private readonly tokenUrl: string | undefined;
  private readonly clientId: string | undefined;
  private readonly clientSecret: string | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.accessToken = options.accessToken;
    this.refreshToken = options.refreshToken;
    this.tokenUrl = options.tokenUrl;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>, params?: PathParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = (path.startsWith("/") ? path : `/${path}`).replace(/\{([^}]+)\}/g, (match, name: string) => {
      const value = params?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${base}${resolved}`);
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

  /** `GET /api/v1/cinema-detail/search/{cinema_name}` */
  async cinemaDetailSearch(cinemaName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/cinema-detail/search/{cinema_name}", { cinema_name: cinemaName }, {}, options);
  }

  /** `GET /api/v1/cinema-schedule/search/{movie_title}` */
  async cinemaScheduleSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/cinema-schedule/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/cinema-schedule/searchall/{param}` */
  async cinemaScheduleSearchAll(param: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/cinema-schedule/searchall/{param}", { param }, {}, options);
  }

  /** `GET /api/v1/cinema-shedule-showtime/search/{movie_title}` */
  async cinemaScheduleShowtimeSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      "/api/v1/cinema-shedule-showtime/search/{movie_title}",
      { movie_title: movieTitle },
      {},
      options
    );
  }

  /** `GET /api/v1/cinema-shedule-showtime/searchall/{param}` */
  async cinemaScheduleShowtimeSearchAll(param: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/cinema-shedule-showtime/searchall/{param}", { param }, {}, options);
  }

  /** `GET /api/v1/cinema/search/{id}` */
  async cinemaSearch(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/cinema/search/{id}", { id }, {}, options);
  }

  /** `GET /api/v1/company-credits/search/{movie_title}` */
  async companyCreditsSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/company-credits/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/company-credits/searchall/{param}` */
  async companyCreditsSearchAll(param: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/company-credits/searchall/{param}", { param }, {}, options);
  }

  /** `GET /api/v1/company/search/{company_name}` */
  async companySearch(companyName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/company/search/{company_name}", { company_name: companyName }, {}, options);
  }

  /** `GET /api/v1/filmography-type/search/{filmography_description}` */
  async filmographyTypeSearch(description: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      "/api/v1/filmography-type/search/{filmography_description}",
      { filmography_description: description },
      {},
      options
    );
  }

  /** `GET /api/v1/filmography/search/{movie_title}` */
  async filmographySearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/filmography/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/filmography/searchall/{param}` */
  async filmographySearchAll(param: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/filmography/searchall/{param}", { param }, {}, options);
  }

  /** `GET /api/v1/genre-type/search/{genre_description}` */
  async genreTypeSearch(description: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      "/api/v1/genre-type/search/{genre_description}",
      { genre_description: description },
      {},
      options
    );
  }

  /** `GET /api/v1/genre/search/{movie_title}` */
  async genreSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/genre/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/genre/searchall/{movie_genre_type}` */
  async genreSearchAll(movieGenreType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/genre/searchall/{movie_genre_type}", { movie_genre_type: movieGenreType }, {}, options);
  }

  /** `GET /api/v1/job/search/{job_title}` */
  async jobSearch(jobTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/job/search/{job_title}", { job_title: jobTitle }, {}, options);
  }

  /** `GET /api/v1/job/searchall/{company_name}` */
  async jobSearchAll(companyName: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/job/searchall/{company_name}", { company_name: companyName }, {}, options);
  }

  /** `GET /api/v1/media/search/{movie_title}` */
  async mediaSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/media/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/media/searchall/{user}` */
  async mediaSearchAll(user: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/media/searchall/{user}", { user }, {}, options);
  }

  /** `GET /api/v1/movie-cast/search/{movie_title}` */
  async movieCastSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/movie-cast/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/movie-cast/searchall/{param}` */
  async movieCastSearchAll(param: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/movie-cast/searchall/{param}", { param }, {}, options);
  }

  /** `GET /api/v1/movie/search/{movie_title}` */
  async movieSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/movie/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/news/search/{title}` */
  async newsSearch(title: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/news/search/{title}", { title }, {}, options);
  }

  /** `GET /api/v1/people/search/{user}` */
  async peopleSearch(user: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/people/search/{user}", { user }, {}, options);
  }

  /** `GET /api/v1/showtime/searchall/{param}` */
  async showtimeSearchAll(param: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/showtime/searchall/{param}", { param }, {}, options);
  }

  /** `GET /api/v1/watchlist/search/{movie_title}` */
  async watchlistSearch(movieTitle: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/watchlist/search/{movie_title}", { movie_title: movieTitle }, {}, options);
  }

  /** `GET /api/v1/watchlist/searchall/{param}` */
  async watchlistSearchAll(param: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/api/v1/watchlist/searchall/{param}", { param }, {}, options);
  }

  /**
   * Exchange the configured refresh token for a fresh access token.
   * Concurrent callers share a single in-flight request (mutex), so a burst of
   * 401 responses never races the OAuth token endpoint.
   */
  async refreshAccessToken(): Promise<string> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }
    if (!this.tokenUrl || !this.refreshToken) {
      throw new Error("OAuth refresh requires tokenUrl and refreshToken");
    }
    const pending = this.performRefresh();
    this.refreshInFlight = pending;
    try {
      return await pending;
    } finally {
      this.refreshInFlight = null;
    }
  }

  private async performRefresh(): Promise<string> {
    if (!this.tokenUrl || !this.refreshToken) {
      throw new Error("OAuth refresh requires tokenUrl and refreshToken");
    }
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: this.refreshToken,
    });
    if (this.clientId) {
      body.set("client_id", this.clientId);
    }
    if (this.clientSecret) {
      body.set("client_secret", this.clientSecret);
    }
    const headers = new Headers({ "Content-Type": "application/x-www-form-urlencoded" });
    const response = await this.fetchFn(this.tokenUrl, { method: "POST", headers, body: body.toString() });
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for token refresh`, response.status, parsed);
    }
    const token = parsed as Partial<TokenResponse> | undefined;
    if (!token || typeof token.access_token !== "string" || token.access_token.length === 0) {
      throw new ApiError("Malformed token response", response.status, parsed);
    }
    this.accessToken = token.access_token;
    if (typeof token.refresh_token === "string" && token.refresh_token.length > 0) {
      this.refreshToken = token.refresh_token;
    }
    return token.access_token;
  }

  private async request(
    method: string,
    path: string,
    params: PathParams,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    retriedAuth = false
  ): Promise<unknown> {
    const url = this.buildUrl(path, query, params);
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && !retriedAuth && this.tokenUrl && this.refreshToken) {
          await this.refreshAccessToken();
          return this.request(method, path, params, query, options, true);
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
