/**
 * Zero-dependency TypeScript SDK for TheTVDB API v3.
 *
 * Each documented operation exists once in the ROUTES table and is dispatched
 * through a single shared request pipeline, so the minified bundle stays small
 * while every method keeps full typing and 100% OpenAPI endpoint parity.
 */
import type {
  Auth,
  CallOptions,
  ClientOptions,
  EndpointSpec,
  EpisodeDataQueryParams,
  EpisodeRecordData,
  FetchLike,
  FilterKeys,
  HeadSeriesOptions,
  Language,
  LanguageData,
  Movie,
  QueryValue,
  ResponseMeta,
  SeriesActors,
  SeriesData,
  SeriesEpisodes,
  SeriesEpisodesQuery,
  SeriesEpisodesQueryParams,
  SeriesEpisodesQueryParamsInput,
  SeriesEpisodesSummary,
  SeriesImageQueryResults,
  SeriesImagesCounts,
  SeriesImagesQueryParams,
  SeriesImagesQueryParamsInput,
  SeriesSearchParams,
  SeriesSearchResults,
  Token,
  UpdateData,
  UpdateDataQueryParams,
  UpdatedMovies,
  UpdatedQueryParams,
  UserData,
  UserFavoritesData,
  UserRatingsData,
  UserRatingsDataNoLinks,
  UserRatingsDataNoLinksEmptyArray,
  UserRatingsQueryParams,
} from "./types";

export type * from "./types";

/** Error carrying the HTTP status and the parsed response body. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://api.thetvdb.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CRLF = /[\r\n\u0000]/;
const CONTROL = /[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const HOSTILE_HEADER = /[\r\n\u0000-\u001F\u007F]/;
const TOKEN_PATTERN = /Bear(?:er)?\s+[A-Za-z0-9._~+/=-]+/g;
const ESCAPES: Record<string, string> = { "/": "%2F", "\\": "%5C", "?": "%3F", "#": "%23" };
const PARAMS = /\{([^}]+)\}/g;
const SLASHES = /\/+$/;
const PATH_UNSAFE = /[/\\?#]/g;

function assertHeaderValue(value: string): void {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
}

/** Validate a header value and return it unchanged. */
export function sanitizeHeaderValue(value: string): string {
  assertHeaderValue(value);
  return value;
}

/** Walk a value and refuse prototype-pollution keys anywhere in the tree. */
export function sanitizeValue<T>(value: T): T {
  if (Array.isArray(value)) {
    for (const entry of value) {
      sanitizeValue(entry);
    }
    return value;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe key rejected: ${key}`);
      }
      sanitizeValue(entry);
    }
  }
  return value;
}

/** Remove every bearer credential from a message before it reaches a caller. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let safe = message.replace(TOKEN_PATTERN, "Bearer [redacted]");
  for (const secret of secrets) {
    if (secret) {
      safe = safe.split(secret).join("[redacted]");
    }
  }
  return safe;
}

/** Interpolate `{name}` path parameters with strict traversal protection. */
export function fillPath(path: string, params: Record<string, string | number>): string {
  return path.replace(PARAMS, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const text = String(value);
    let decoded: string;
    try {
      decoded = decodeURIComponent(text).toLowerCase();
    } catch {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("\u0000")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return text.replace(PATH_UNSAFE, (char) => ESCAPES[char] ?? char);
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryAfterMs(headers: Headers): number | null {
  const raw = headers.get("Retry-After");
  const seconds = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : null;
}

interface Extra {
  query?: Record<string, QueryValue>;
  params?: Record<string, string | number>;
  body?: unknown;
}

interface RefreshFlight {
  readonly key: string;
  readonly promise: Promise<Token>;
}

/**
 * Zero-dependency TheTVDB v3 client built on `fetch`, `URL`, `Headers` and
 * `AbortController` only. Every route runs through `send()`, so auth, retries,
 * redaction and error mapping exist exactly once.
 */
export class OrchidClient {
  readonly baseUrl: string;
  token: string | undefined;
  private readonly fetchImpl: FetchLike;
  private readonly apiKey: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private refreshInFlight: RefreshFlight | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(SLASHES, "");
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.defaultHeaders = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 250;
  }

  /** Build a fully qualified, origin-locked URL for a route. */
  buildUrl(path: string, query?: Record<string, QueryValue>, params?: Record<string, string | number>): URL {
    const base = new URL(this.baseUrl);
    const url = new URL(`${this.baseUrl}${params ? fillPath(path, params) : path}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("Unsupported origin override");
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Unsafe query key rejected: ${key}`);
        }
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url;
  }

  /** One request through the shared pipeline: headers, retries, errors, redaction. */
  private async send<T>(method: string, path: string, opts: CallOptions & Extra = {}): Promise<{ status: number; headers: Headers; body: T }> {
    const url = this.buildUrl(path, opts.query, opts.params);
    const token = opts.token ?? this.token;
    const headers = new Headers();
    const merged = { Accept: "application/json", ...this.defaultHeaders, ...opts.headers };
    for (const [name, value] of Object.entries(merged)) {
      if (HOSTILE_HEADER.test(name)) {
        throw new Error("Invalid header name");
      }
      assertHeaderValue(value);
      headers.set(name, value);
    }
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    if (opts.language) {
      headers.set("Accept-Language", sanitizeHeaderValue(opts.language));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      sanitizeValue(opts.body);
      payload = JSON.stringify(opts.body);
      headers.set("Content-Type", "application/json");
    }
    const secrets = [token, this.apiKey];
    for (let attempt = 0; ; attempt += 1) {
      let response: Response;
      try {
        response = await this.fetchImpl(url.toString(), { method, headers, body: payload, signal: opts.signal });
      } catch (error) {
        throw new Error(redactSecrets(error instanceof Error ? error.message : String(error), secrets));
      }
      if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
        await delay(retryAfterMs(response.headers) ?? this.baseDelayMs * 2 ** attempt);
        continue;
      }
      const text = await response.text();
      let parsed: unknown;
      if (text.length > 0) {
        try {
          parsed = JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new Error("Malformed JSON response");
          }
          parsed = { raw: text };
        }
      }
      if (!response.ok) {
        const detail = parsed === undefined ? text : JSON.stringify(parsed);
        throw new ApiError(response.status, redactSecrets(`HTTP ${response.status}: ${detail}`, secrets), parsed);
      }
      return { status: response.status, headers: response.headers, body: parsed as T };
    }
  }

  /** Dispatch one operation id through the ROUTES table. */
  private async call<T>(id: keyof typeof ROUTES, opts: CallOptions = {}, extra: Extra = {}): Promise<T> {
    const [method, path] = ROUTES[id];
    const result = await this.send<T>(method, path, { ...opts, ...extra });
    return result.body;
  }

  /** Adopt a freshly issued token so later calls authenticate with it. */
  private adopt(token: Token | null | undefined): Token | undefined {
    if (typeof token?.token === "string" && token.token.length > 0) {
      this.token = token.token;
    }
    return token ?? undefined;
  }

  /** Exchange API key and credentials for a JWT token and adopt it. */
  async login(auth: Auth = {}, opts: CallOptions = {}): Promise<Token> {
    sanitizeValue(auth);
    const body = { apikey: auth.apikey ?? this.apiKey, username: auth.username, userkey: auth.userkey };
    const token = await this.call<Token | null>("login", opts, { body });
    this.adopt(token);
    return token ?? {};
  }

  /**
   * Refresh the current token and adopt the rotated one. Concurrent callers
   * that authenticate the same way share exactly one in-flight request.
   */
  refreshToken(opts: CallOptions = {}): Promise<Token> {
    const key = opts.token ?? "";
    const flight = this.refreshInFlight;
    if (flight && flight.key === key) {
      return flight.promise;
    }
    const promise = this.call<Token | null>("refreshToken", opts)
      .then((token) => this.adopt(token) ?? {})
      .finally(() => {
        if (this.refreshInFlight?.promise === promise) {
          this.refreshInFlight = null;
        }
      });
    this.refreshInFlight = { key, promise };
    return promise;
  }

  getEpisode(id: number, opts: CallOptions = {}): Promise<EpisodeRecordData> {
    return this.call("getEpisode", opts, { params: { id } });
  }

  getLanguages(opts: CallOptions = {}): Promise<LanguageData> {
    return this.call("getLanguages", opts);
  }

  getLanguage(id: string | number, opts: CallOptions = {}): Promise<Language> {
    return this.call("getLanguage", opts, { params: { id } });
  }

  getMovie(id: number, opts: CallOptions = {}): Promise<Movie> {
    return this.call("getMovie", opts, { params: { id } });
  }

  getMovieUpdates(since: string, opts: CallOptions = {}): Promise<UpdatedMovies> {
    return this.call("getMovieUpdates", opts, { query: { since } });
  }

  searchSeries(params: SeriesSearchParams = {}, opts: CallOptions = {}): Promise<SeriesSearchResults> {
    return this.call("searchSeries", opts, { query: { ...params } });
  }

  getSearchSeriesParams(opts: CallOptions = {}): Promise<EpisodeDataQueryParams> {
    return this.call("getSearchSeriesParams", opts);
  }

  getSeries(id: number, opts: CallOptions = {}): Promise<SeriesData> {
    return this.call("getSeries", opts, { params: { id } });
  }

  async headSeries(id: number, opts: HeadSeriesOptions = {}): Promise<ResponseMeta> {
    const [method, path] = ROUTES.headSeries;
    const result = await this.send<unknown>(method, path, { ...opts, params: { id } });
    const headers: Record<string, string> = {};
    result.headers.forEach((value, key) => {
      headers[key] = value;
    });
    return { status: result.status, headers };
  }

  getSeriesActors(id: number, opts: CallOptions = {}): Promise<SeriesActors> {
    return this.call("getSeriesActors", opts, { params: { id } });
  }

  getSeriesEpisodes(id: number, page?: string, opts: CallOptions = {}): Promise<SeriesEpisodes> {
    return this.call("getSeriesEpisodes", opts, { params: { id }, query: { page } });
  }

  querySeriesEpisodes(id: number, params: SeriesEpisodesQueryParamsInput = {}, opts: CallOptions = {}): Promise<SeriesEpisodesQuery> {
    return this.call("querySeriesEpisodes", opts, { params: { id }, query: { ...params } });
  }

  getSeriesEpisodesQueryParams(id: number, opts: CallOptions = {}): Promise<SeriesEpisodesQueryParams> {
    return this.call("getSeriesEpisodesQueryParams", opts, { params: { id } });
  }

  getSeriesEpisodesSummary(id: number, opts: CallOptions = {}): Promise<SeriesEpisodesSummary> {
    return this.call("getSeriesEpisodesSummary", opts, { params: { id } });
  }

  filterSeries(id: number, keys: string, opts: CallOptions = {}): Promise<SeriesData> {
    return this.call("filterSeries", opts, { params: { id }, query: { keys } });
  }

  getSeriesFilterParams(id: number, opts: CallOptions = {}): Promise<FilterKeys> {
    return this.call("getSeriesFilterParams", opts, { params: { id } });
  }

  getSeriesImages(id: number, opts: CallOptions = {}): Promise<SeriesImagesCounts> {
    return this.call("getSeriesImages", opts, { params: { id } });
  }

  querySeriesImages(id: number, params: SeriesImagesQueryParamsInput = {}, opts: CallOptions = {}): Promise<SeriesImageQueryResults> {
    return this.call("querySeriesImages", opts, { params: { id }, query: { ...params } });
  }

  getSeriesImagesQueryParams(id: number, opts: CallOptions = {}): Promise<SeriesImagesQueryParams> {
    return this.call("getSeriesImagesQueryParams", opts, { params: { id } });
  }

  getUpdatedQuery(params: UpdatedQueryParams, opts: CallOptions = {}): Promise<UpdateData> {
    return this.call("getUpdatedQuery", opts, { query: { ...params } });
  }

  getUpdatedQueryParams(opts: CallOptions = {}): Promise<UpdateDataQueryParams> {
    return this.call("getUpdatedQueryParams", opts);
  }

  getUser(opts: CallOptions = {}): Promise<UserData> {
    return this.call("getUser", opts);
  }

  getUserFavorites(opts: CallOptions = {}): Promise<UserFavoritesData> {
    return this.call("getUserFavorites", opts);
  }

  deleteUserFavorite(id: number, opts: CallOptions = {}): Promise<UserFavoritesData> {
    return this.call("deleteUserFavorite", opts, { params: { id } });
  }

  addUserFavorite(id: number, opts: CallOptions = {}): Promise<UserFavoritesData> {
    return this.call("addUserFavorite", opts, { params: { id } });
  }

  getUserRatings(opts: CallOptions = {}): Promise<UserRatingsData> {
    return this.call("getUserRatings", opts);
  }

  queryUserRatings(itemType?: string, opts: CallOptions = {}): Promise<UserRatingsData> {
    return this.call("queryUserRatings", opts, { query: { itemType } });
  }

  getUserRatingsQueryParams(opts: CallOptions = {}): Promise<UserRatingsQueryParams> {
    return this.call("getUserRatingsQueryParams", opts);
  }

  deleteUserRating(itemType: string, itemId: number, opts: CallOptions = {}): Promise<UserRatingsDataNoLinksEmptyArray> {
    return this.call("deleteUserRating", opts, { params: { itemType, itemId } });
  }

  updateUserRating(itemType: string, itemId: number, itemRating: number, opts: CallOptions = {}): Promise<UserRatingsDataNoLinks> {
    return this.call("updateUserRating", opts, { params: { itemType, itemId, itemRating } });
  }
}

/** Create an {@link OrchidClient} with the given options. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Operation id to `[method, path]` table; the single source of truth for routes. */
const ROUTES = {
  getEpisode: ["GET", "/episodes/{id}"],
  getLanguages: ["GET", "/languages"],
  getLanguage: ["GET", "/languages/{id}"],
  login: ["POST", "/login"],
  getMovie: ["GET", "/movies/{id}"],
  getMovieUpdates: ["GET", "/movieupdates"],
  refreshToken: ["GET", "/refresh_token"],
  searchSeries: ["GET", "/search/series"],
  getSearchSeriesParams: ["GET", "/search/series/params"],
  getSeries: ["GET", "/series/{id}"],
  headSeries: ["HEAD", "/series/{id}"],
  getSeriesActors: ["GET", "/series/{id}/actors"],
  getSeriesEpisodes: ["GET", "/series/{id}/episodes"],
  querySeriesEpisodes: ["GET", "/series/{id}/episodes/query"],
  getSeriesEpisodesQueryParams: ["GET", "/series/{id}/episodes/query/params"],
  getSeriesEpisodesSummary: ["GET", "/series/{id}/episodes/summary"],
  filterSeries: ["GET", "/series/{id}/filter"],
  getSeriesFilterParams: ["GET", "/series/{id}/filter/params"],
  getSeriesImages: ["GET", "/series/{id}/images"],
  querySeriesImages: ["GET", "/series/{id}/images/query"],
  getSeriesImagesQueryParams: ["GET", "/series/{id}/images/query/params"],
  getUpdatedQuery: ["GET", "/updated/query"],
  getUpdatedQueryParams: ["GET", "/updated/query/params"],
  getUser: ["GET", "/user"],
  getUserFavorites: ["GET", "/user/favorites"],
  deleteUserFavorite: ["DELETE", "/user/favorites/{id}"],
  addUserFavorite: ["PUT", "/user/favorites/{id}"],
  getUserRatings: ["GET", "/user/ratings"],
  queryUserRatings: ["GET", "/user/ratings/query"],
  getUserRatingsQueryParams: ["GET", "/user/ratings/query/params"],
  deleteUserRating: ["DELETE", "/user/ratings/{itemType}/{itemId}"],
  updateUserRating: ["PUT", "/user/ratings/{itemType}/{itemId}/{itemRating}"],
} as const;

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: Array<EndpointSpec> = Object.entries(ROUTES).map(([operationId, [method, path]]) => ({
  method,
  path,
  operationId,
}));
