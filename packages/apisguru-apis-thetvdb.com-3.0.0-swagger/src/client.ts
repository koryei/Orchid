/**
 * Zero-dependency TypeScript SDK for TheTVDB API v3
 * (`apisguru-apis-thetvdb.com-3.0.0-swagger`).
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
  { method: "GET", path: "/episodes/{id}", operationId: "getEpisode" },
  { method: "GET", path: "/languages", operationId: "getLanguages" },
  { method: "GET", path: "/languages/{id}", operationId: "getLanguage" },
  { method: "POST", path: "/login", operationId: "login" },
  { method: "GET", path: "/movies/{id}", operationId: "getMovie" },
  { method: "GET", path: "/movieupdates", operationId: "getMovieUpdates" },
  { method: "GET", path: "/refresh_token", operationId: "refreshToken" },
  { method: "GET", path: "/search/series", operationId: "searchSeries" },
  { method: "GET", path: "/search/series/params", operationId: "getSearchSeriesParams" },
  { method: "GET", path: "/series/{id}", operationId: "getSeries" },
  { method: "HEAD", path: "/series/{id}", operationId: "headSeries" },
  { method: "GET", path: "/series/{id}/actors", operationId: "getSeriesActors" },
  { method: "GET", path: "/series/{id}/episodes", operationId: "getSeriesEpisodes" },
  { method: "GET", path: "/series/{id}/episodes/query", operationId: "querySeriesEpisodes" },
  { method: "GET", path: "/series/{id}/episodes/query/params", operationId: "getSeriesEpisodesQueryParams" },
  { method: "GET", path: "/series/{id}/episodes/summary", operationId: "getSeriesEpisodesSummary" },
  { method: "GET", path: "/series/{id}/filter", operationId: "filterSeries" },
  { method: "GET", path: "/series/{id}/filter/params", operationId: "getSeriesFilterParams" },
  { method: "GET", path: "/series/{id}/images", operationId: "getSeriesImages" },
  { method: "GET", path: "/series/{id}/images/query", operationId: "querySeriesImages" },
  { method: "GET", path: "/series/{id}/images/query/params", operationId: "getSeriesImagesQueryParams" },
  { method: "GET", path: "/updated/query", operationId: "getUpdatedQuery" },
  { method: "GET", path: "/updated/query/params", operationId: "getUpdatedQueryParams" },
  { method: "GET", path: "/user", operationId: "getUser" },
  { method: "GET", path: "/user/favorites", operationId: "getUserFavorites" },
  { method: "DELETE", path: "/user/favorites/{id}", operationId: "deleteUserFavorite" },
  { method: "PUT", path: "/user/favorites/{id}", operationId: "addUserFavorite" },
  { method: "GET", path: "/user/ratings", operationId: "getUserRatings" },
  { method: "GET", path: "/user/ratings/query", operationId: "queryUserRatings" },
  { method: "GET", path: "/user/ratings/query/params", operationId: "getUserRatingsQueryParams" },
  { method: "DELETE", path: "/user/ratings/{itemType}/{itemId}", operationId: "deleteUserRating" },
  { method: "PUT", path: "/user/ratings/{itemType}/{itemId}/{itemRating}", operationId: "updateUserRating" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Shared error envelope used by many TheTVDB responses. */
export interface JSONErrors {
  readonly invalidFilters?: readonly string[];
  readonly invalidLanguage?: string;
  readonly invalidQueryParams?: readonly string[];
}

/** Pagination links returned alongside paginated collections. */
export interface Links {
  readonly first?: number;
  readonly last?: number;
  readonly next?: number;
  readonly previous?: number;
}

/** Credentials accepted by `POST /login`. */
export interface Auth {
  readonly apikey?: string;
  readonly username?: string;
  readonly userkey?: string;
}

/** JWT envelope returned by `/login` and `/refresh_token`. */
export interface Token {
  readonly token?: string;
}

/** A language record from `/languages`. */
export interface Language {
  readonly id?: number;
  readonly abbreviation?: string;
  readonly englishName?: string;
  readonly name?: string;
}

/** `GET /languages` response envelope. */
export interface LanguageData {
  readonly data?: readonly Language[];
}

/** A movie record from `GET /movies/{id}`. */
export interface Movie {
  readonly id?: number;
  readonly url?: string;
  readonly runtime?: number;
  readonly genres?: readonly { readonly id?: number; readonly name?: string; readonly url?: string }[];
  readonly artworks?: readonly {
    readonly id?: string;
    readonly artwork_type?: string;
    readonly url?: string;
    readonly thumb_url?: string;
    readonly width?: number;
    readonly height?: number;
    readonly is_primary?: boolean;
  }[];
  readonly trailers?: readonly { readonly name?: string; readonly url?: string }[];
  readonly translations?: readonly {
    readonly language_code?: string;
    readonly name?: string;
    readonly overview?: string;
    readonly tagline?: string;
    readonly is_primary?: boolean;
  }[];
}

/** `GET /movieupdates` response. */
export interface UpdatedMovies {
  readonly movies?: readonly number[];
}

/** An episode record. */
export interface Episode {
  readonly id?: number;
  readonly seriesId?: string;
  readonly episodeName?: string;
  readonly overview?: string;
  readonly absoluteNumber?: number;
  readonly airedSeason?: number;
  readonly airedEpisodeNumber?: number;
  readonly dvdSeason?: number;
  readonly dvdEpisodeNumber?: number;
  readonly firstAired?: string;
  readonly lastUpdated?: number;
  readonly siteRating?: number;
  readonly siteRatingCount?: number;
  readonly imdbId?: string;
  readonly directors?: readonly string[];
  readonly writers?: readonly string[];
  readonly guestStars?: readonly string[];
}

/** `GET /episodes/{id}` response envelope. */
export interface EpisodeRecordData {
  readonly data?: Episode;
  readonly errors?: JSONErrors;
}

/** A series record. */
export interface Series {
  readonly id?: number;
  readonly seriesName?: string;
  readonly aliases?: readonly string[];
  readonly banner?: string;
  readonly firstAired?: string;
  readonly genre?: readonly string[];
  readonly imdbId?: string;
  readonly lastUpdated?: number;
  readonly network?: string;
  readonly overview?: string;
  readonly runtime?: string;
  readonly slug?: string;
  readonly status?: string;
  readonly siteRating?: number;
  readonly siteRatingCount?: number;
  readonly zap2itId?: string;
}

/** `GET /series/{id}` and `GET /series/{id}/filter` response envelope. */
export interface SeriesData {
  readonly data?: Series;
  readonly errors?: JSONErrors;
}

/** A series actor record. */
export interface SeriesActorsData {
  readonly id?: number;
  readonly name?: string;
  readonly role?: string;
  readonly image?: string;
  readonly sortOrder?: number;
  readonly seriesId?: number;
  readonly lastUpdated?: string;
}

/** `GET /series/{id}/actors` response envelope. */
export interface SeriesActors {
  readonly data?: readonly SeriesActorsData[];
  readonly errors?: JSONErrors;
}

/** `GET /series/{id}/episodes` response envelope. */
export interface SeriesEpisodes {
  readonly data?: readonly Episode[];
  readonly errors?: JSONErrors;
  readonly links?: Links;
}

/** `GET /series/{id}/episodes/query` response envelope. */
export interface SeriesEpisodesQuery {
  readonly data?: readonly Episode[];
  readonly errors?: JSONErrors;
  readonly links?: Links;
}

/** `GET /series/{id}/episodes/query/params` response envelope. */
export interface SeriesEpisodesQueryParams {
  readonly data?: readonly string[];
}

/** `GET /series/{id}/episodes/summary` response. */
export interface SeriesEpisodesSummary {
  readonly airedEpisodes?: string;
  readonly airedSeasons?: readonly string[];
  readonly dvdEpisodes?: string;
  readonly dvdSeasons?: readonly string[];
}

/** `GET /series/{id}/filter/params` response. */
export interface FilterKeys {
  readonly data?: readonly string[];
}

/** One image query result record. */
export interface SeriesImageQueryResult {
  readonly id?: number;
  readonly fileName?: string;
  readonly keyType?: string;
  readonly languageId?: number;
  readonly resolution?: string;
  readonly subKey?: string;
  readonly thumbnail?: string;
  readonly ratingsInfo?: { readonly average?: number; readonly count?: number };
}

/** `GET /series/{id}/images/query` response envelope. */
export interface SeriesImageQueryResults {
  readonly data?: readonly SeriesImageQueryResult[];
  readonly errors?: JSONErrors;
}

/** Image counts per type. */
export interface SeriesImagesCount {
  readonly fanart?: number;
  readonly poster?: number;
  readonly season?: number;
  readonly seasonwide?: number;
  readonly series?: number;
}

/** `GET /series/{id}/images` response envelope. */
export interface SeriesImagesCounts {
  readonly data?: SeriesImagesCount;
}

/** One image query parameter record. */
export interface SeriesImagesQueryParam {
  readonly keyType?: string;
  readonly languageId?: string;
  readonly resolution?: readonly string[];
  readonly subKey?: readonly string[];
}

/** `GET /series/{id}/images/query/params` response envelope. */
export interface SeriesImagesQueryParams {
  readonly data?: readonly SeriesImagesQueryParam[];
}

/** A series search hit. */
export interface SeriesSearchResult {
  readonly id?: number;
  readonly seriesName?: string;
  readonly aliases?: readonly string[];
  readonly banner?: string;
  readonly image?: string;
  readonly poster?: string;
  readonly firstAired?: string;
  readonly network?: string;
  readonly overview?: string;
  readonly slug?: string;
  readonly status?: string;
}

/** `GET /search/series` response envelope. */
export interface SeriesSearchResults {
  readonly data?: readonly SeriesSearchResult[];
}

/** `GET /search/series/params` response envelope. */
export interface EpisodeDataQueryParams {
  readonly data?: readonly string[];
}

/** One update record. */
export interface Update {
  readonly id?: number;
  readonly lastUpdated?: number;
}

/** `GET /updated/query` response envelope. */
export interface UpdateData {
  readonly data?: readonly Update[];
  readonly errors?: JSONErrors;
}

/** `GET /updated/query/params` response envelope. */
export interface UpdateDataQueryParams {
  readonly data?: readonly string[];
}

/** The authenticated user record. */
export interface User {
  readonly userName?: string;
  readonly language?: string;
  readonly favoritesDisplaymode?: string;
}

/** `GET /user` response envelope. */
export interface UserData {
  readonly data?: User;
}

/** Favorites collection. */
export interface UserFavorites {
  readonly favorites?: readonly string[];
}

/** `GET /user/favorites` response envelope. */
export interface UserFavoritesData {
  readonly data?: UserFavorites;
  readonly errors?: JSONErrors;
}

/** One user rating record. */
export interface UserRatings {
  readonly rating?: number;
  readonly ratingItemId?: number;
  readonly ratingType?: string;
}

/** `GET /user/ratings` response envelope. */
export interface UserRatingsData {
  readonly data?: readonly UserRatings[];
  readonly errors?: JSONErrors;
  readonly links?: Links;
}

/** Rating response without pagination links. */
export interface UserRatingsDataNoLinks {
  readonly data?: readonly UserRatings[];
}

/** Empty-array rating response returned by deletes. */
export interface UserRatingsDataNoLinksEmptyArray {
  readonly data?: readonly unknown[];
}

/** `GET /user/ratings/query/params` response envelope. */
export interface UserRatingsQueryParams {
  readonly data?: readonly string[];
}

/** Response metadata returned by `HEAD` requests. */
export interface ResponseMeta {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.thetvdb.com`. */
  baseUrl?: string;
  /** API key sent with `POST /login` when no body key is provided. */
  apiKey?: string;
  /** JWT token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  readonly signal?: AbortSignal;
  readonly token?: string;
  readonly language?: string;
}

/** Options for `HEAD /series/{id}`. */
export interface HeadSeriesOptions extends CallOptions {}

/** Options for `POST /login`. */
export interface LoginOptions extends CallOptions {
  /** Overrides the client-level API key. */
  readonly apiKey?: string;
}

/** Query parameters for `GET /search/series`. */
export interface SeriesSearchParams extends CallOptions {
  readonly name?: string;
  readonly imdbId?: string;
  readonly zap2itId?: string;
  readonly slug?: string;
}

/** Query parameters for `GET /series/{id}/episodes/query`. */
export interface SeriesEpisodesQueryParamsInput extends CallOptions {
  readonly absoluteNumber?: string;
  readonly airedSeason?: string;
  readonly airedEpisode?: string;
  readonly dvdSeason?: string;
  readonly dvdEpisode?: string;
  readonly imdbId?: string;
  readonly page?: string;
}

/** Query parameters for `GET /series/{id}/images/query`. */
export interface SeriesImagesQueryParamsInput extends CallOptions {
  readonly keyType?: string;
  readonly resolution?: string;
  readonly subKey?: string;
}

/** Query parameters for `GET /updated/query`. */
export interface UpdatedQueryParams extends CallOptions {
  readonly fromTime: string;
  readonly toTime?: string;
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

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
}

interface ExecOptions extends CallOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly pathParams?: Record<string, string | number>;
}

const DEFAULT_BASE_URL = "https://api.thetvdb.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const MAX_QUERY_KEY_LENGTH = 128;
const MAX_QUERY_VALUE_LENGTH = 8_192;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Reject CRLF, NUL and other control characters used for header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0001-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value.trim();
}

/**
 * Encode one path parameter, blocking traversal, encoded separators, dot
 * segments and scheme/host overrides before percent-encoding.
 */
export function encodePathParam(key: string, value: string | number): string {
  const text = String(value);
  if (text.length === 0 || text.length > 2048) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(text)) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  const lowered = text.toLowerCase();
  if (lowered.includes("..") || lowered.includes("%2e") || lowered.includes("%2f") || lowered.includes("%5c")) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  if (text.includes("\\") || lowered.includes("://")) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  return encodeURIComponent(text);
}

/**
 * Sanitize a JSON-ish value: refuse `__proto__`, `constructor` and `prototype`
 * keys so attacker payloads cannot pollute object prototypes.
 */
export function sanitizeValue<T>(value: T, depth = 0): T {
  if (depth > 32) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry: unknown) => sanitizeValue(entry, depth + 1)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe key rejected: ${key}`);
      }
      out[key] = sanitizeValue(entry, depth + 1);
    }
    return out as unknown as T;
  }
  return value;
}

/** Redact bearer tokens and API keys from any message before it is surfaced. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let out = message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(/("?(?:token|apikey|userkey|password)"?\s*[:=]\s*"?)[^"\s,&}]+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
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
 * Substitute `{name}` placeholders with URL-encoded path parameter values.
 *
 * Values are encoded so `?` and `#` cannot escape the path segment, and dot
 * segments are rejected to block path traversal.
 */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(key, value);
  });
}

/**
 * Typed client for TheTVDB API v3.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const { token } = await client.login({ username: "user", userkey: "key" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<Token> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    query?: Record<string, QueryValue>,
    pathParams?: Record<string, string | number>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = pathParams ? fillPath(path, pathParams) : path;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe query key rejected: ${key}`);
      }
      if (key.length > MAX_QUERY_KEY_LENGTH || /[\u0000-\u001f\u007f]/.test(key)) {
        throw new Error("Invalid query key");
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_QUERY_VALUE_LENGTH || /[\u0000-\u001f\u007f]/.test(text)) {
          throw new Error(`Invalid query value for ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /episodes/{id}` — full information for a given episode id. */
  async getEpisode(id: number, opts: CallOptions = {}): Promise<EpisodeRecordData> {
    const res = await this.exec("GET", "/episodes/{id}", { ...opts, pathParams: { id } });
    return res.body as EpisodeRecordData;
  }

  /** `GET /languages` — all available languages. */
  async getLanguages(opts: CallOptions = {}): Promise<LanguageData> {
    const res = await this.exec("GET", "/languages", opts);
    return res.body as LanguageData;
  }

  /** `GET /languages/{id}` — information about a particular language. */
  async getLanguage(id: string | number, opts: CallOptions = {}): Promise<Language> {
    const res = await this.exec("GET", "/languages/{id}", { ...opts, pathParams: { id } });
    return res.body as Language;
  }

  /** `POST /login` — exchange API key and credentials for a JWT token. */
  async login(credentials: Auth = {}, opts: LoginOptions = {}): Promise<Token> {
    const body: Auth = sanitizeValue({
      ...credentials,
      apikey: credentials.apikey ?? opts.apiKey ?? this.apiKey,
    });
    const res = await this.exec("POST", "/login", { ...opts, body });
    return res.body as Token;
  }

  /** `GET /movies/{id}` — movie record for the given movie id. */
  async getMovie(id: number, opts: CallOptions = {}): Promise<Movie> {
    const res = await this.exec("GET", "/movies/{id}", { ...opts, pathParams: { id } });
    return res.body as Movie;
  }

  /** `GET /movieupdates` — movie ids updated since a timestamp. */
  async getMovieUpdates(since: string, opts: CallOptions = {}): Promise<UpdatedMovies> {
    const res = await this.exec("GET", "/movieupdates", opts, { since });
    return res.body as UpdatedMovies;
  }

  /**
   * `GET /refresh_token` — refresh the current JWT token.
   *
   * Concurrent callers share a single in-flight refresh so a token is never
   * rotated twice in a race and a stale token is never resurrected.
   */
  async refreshToken(opts: CallOptions = {}): Promise<Token> {
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const pending = this.exec("GET", "/refresh_token", opts)
      .then((res) => res.body as Token)
      .finally(() => {
        this.refreshInFlight = null;
      });
    this.refreshInFlight = pending;
    return pending;
  }

  /** `GET /search/series` — search series by name, imdb, zap2it or slug. */
  async searchSeries(params: SeriesSearchParams = {}): Promise<SeriesSearchResults> {
    const { name, imdbId, zap2itId, slug, ...opts } = params;
    const res = await this.exec("GET", "/search/series", opts, { name, imdbId, zap2itId, slug });
    return res.body as SeriesSearchResults;
  }

  /** `GET /search/series/params` — valid query keys for `/search/series`. */
  async getSearchSeriesParams(opts: CallOptions = {}): Promise<EpisodeDataQueryParams> {
    const res = await this.exec("GET", "/search/series/params", opts);
    return res.body as EpisodeDataQueryParams;
  }

  /** `GET /series/{id}` — full series record. */
  async getSeries(id: number, opts: CallOptions = {}): Promise<SeriesData> {
    const res = await this.exec("GET", "/series/{id}", { ...opts, pathParams: { id } });
    return res.body as SeriesData;
  }

  /** `HEAD /series/{id}` — header information only, e.g. `Last-Updated`. */
  async headSeries(id: number, opts: HeadSeriesOptions = {}): Promise<ResponseMeta> {
    const res = await this.exec("HEAD", "/series/{id}", { ...opts, pathParams: { id } });
    const headers: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      headers[key] = value;
    });
    return { status: res.status, headers };
  }

  /** `GET /series/{id}/actors` — actors for the given series. */
  async getSeriesActors(id: number, opts: CallOptions = {}): Promise<SeriesActors> {
    const res = await this.exec("GET", "/series/{id}/actors", { ...opts, pathParams: { id } });
    return res.body as SeriesActors;
  }

  /** `GET /series/{id}/episodes` — paginated episodes of a series. */
  async getSeriesEpisodes(id: number, page?: string, opts: CallOptions = {}): Promise<SeriesEpisodes> {
    const res = await this.exec("GET", "/series/{id}/episodes", { ...opts, pathParams: { id } }, { page });
    return res.body as SeriesEpisodes;
  }

  /** `GET /series/{id}/episodes/query` — query episodes of a series. */
  async querySeriesEpisodes(
    id: number,
    params: SeriesEpisodesQueryParamsInput = {}
  ): Promise<SeriesEpisodesQuery> {
    const { absoluteNumber, airedSeason, airedEpisode, dvdSeason, dvdEpisode, imdbId, page, ...opts } = params;
    const res = await this.exec(
      "GET",
      "/series/{id}/episodes/query",
      { ...opts, pathParams: { id } },
      { absoluteNumber, airedSeason, airedEpisode, dvdSeason, dvdEpisode, imdbId, page }
    );
    return res.body as SeriesEpisodesQuery;
  }

  /** `GET /series/{id}/episodes/query/params` — allowed query keys. */
  async getSeriesEpisodesQueryParams(id: number, opts: CallOptions = {}): Promise<SeriesEpisodesQueryParams> {
    const res = await this.exec("GET", "/series/{id}/episodes/query/params", { ...opts, pathParams: { id } });
    return res.body as SeriesEpisodesQueryParams;
  }

  /** `GET /series/{id}/episodes/summary` — episode and season summary. */
  async getSeriesEpisodesSummary(id: number, opts: CallOptions = {}): Promise<SeriesEpisodesSummary> {
    const res = await this.exec("GET", "/series/{id}/episodes/summary", { ...opts, pathParams: { id } });
    return res.body as SeriesEpisodesSummary;
  }

  /** `GET /series/{id}/filter` — series record filtered by key list. */
  async filterSeries(id: number, keys: string, opts: CallOptions = {}): Promise<SeriesData> {
    const res = await this.exec("GET", "/series/{id}/filter", { ...opts, pathParams: { id } }, { keys });
    return res.body as SeriesData;
  }

  /** `GET /series/{id}/filter/params` — keys available for filtering. */
  async getSeriesFilterParams(id: number, opts: CallOptions = {}): Promise<FilterKeys> {
    const res = await this.exec("GET", "/series/{id}/filter/params", { ...opts, pathParams: { id } });
    return res.body as FilterKeys;
  }

  /** `GET /series/{id}/images` — image summary for a series. */
  async getSeriesImages(id: number, opts: CallOptions = {}): Promise<SeriesImagesCounts> {
    const res = await this.exec("GET", "/series/{id}/images", { ...opts, pathParams: { id } });
    return res.body as SeriesImagesCounts;
  }

  /** `GET /series/{id}/images/query` — query images of a series. */
  async querySeriesImages(
    id: number,
    params: SeriesImagesQueryParamsInput = {}
  ): Promise<SeriesImageQueryResults> {
    const { keyType, resolution, subKey, ...opts } = params;
    const res = await this.exec(
      "GET",
      "/series/{id}/images/query",
      { ...opts, pathParams: { id } },
      { keyType, resolution, subKey }
    );
    return res.body as SeriesImageQueryResults;
  }

  /** `GET /series/{id}/images/query/params` — allowed image query keys. */
  async getSeriesImagesQueryParams(id: number, opts: CallOptions = {}): Promise<SeriesImagesQueryParams> {
    const res = await this.exec("GET", "/series/{id}/images/query/params", { ...opts, pathParams: { id } });
    return res.body as SeriesImagesQueryParams;
  }

  /** `GET /updated/query` — series updated in the given timeframe. */
  async getUpdatedQuery(params: UpdatedQueryParams): Promise<UpdateData> {
    const { fromTime, toTime, ...opts } = params;
    const res = await this.exec("GET", "/updated/query", opts, { fromTime, toTime });
    return res.body as UpdateData;
  }

  /** `GET /updated/query/params` — valid query keys for updates. */
  async getUpdatedQueryParams(opts: CallOptions = {}): Promise<UpdateDataQueryParams> {
    const res = await this.exec("GET", "/updated/query/params", opts);
    return res.body as UpdateDataQueryParams;
  }

  /** `GET /user` — the currently authenticated user. */
  async getUser(opts: CallOptions = {}): Promise<UserData> {
    const res = await this.exec("GET", "/user", opts);
    return res.body as UserData;
  }

  /** `GET /user/favorites` — favorite series of the current user. */
  async getUserFavorites(opts: CallOptions = {}): Promise<UserFavoritesData> {
    const res = await this.exec("GET", "/user/favorites", opts);
    return res.body as UserFavoritesData;
  }

  /** `DELETE /user/favorites/{id}` — remove a series from favorites. */
  async deleteUserFavorite(id: number, opts: CallOptions = {}): Promise<UserFavoritesData> {
    const res = await this.exec("DELETE", "/user/favorites/{id}", { ...opts, pathParams: { id } });
    return res.body as UserFavoritesData;
  }

  /** `PUT /user/favorites/{id}` — add a series to favorites. */
  async addUserFavorite(id: number, opts: CallOptions = {}): Promise<UserFavoritesData> {
    const res = await this.exec("PUT", "/user/favorites/{id}", { ...opts, pathParams: { id } });
    return res.body as UserFavoritesData;
  }

  /** `GET /user/ratings` — all ratings of the current user. */
  async getUserRatings(opts: CallOptions = {}): Promise<UserRatingsData> {
    const res = await this.exec("GET", "/user/ratings", opts);
    return res.body as UserRatingsData;
  }

  /** `GET /user/ratings/query` — ratings matching an item type. */
  async queryUserRatings(itemType?: string, opts: CallOptions = {}): Promise<UserRatingsData> {
    const res = await this.exec("GET", "/user/ratings/query", opts, { itemType });
    return res.body as UserRatingsData;
  }

  /** `GET /user/ratings/query/params` — valid rating query params. */
  async getUserRatingsQueryParams(opts: CallOptions = {}): Promise<UserRatingsQueryParams> {
    const res = await this.exec("GET", "/user/ratings/query/params", opts);
    return res.body as UserRatingsQueryParams;
  }

  /** `DELETE /user/ratings/{itemType}/{itemId}` — delete one rating. */
  async deleteUserRating(
    itemType: string,
    itemId: number,
    opts: CallOptions = {}
  ): Promise<UserRatingsDataNoLinksEmptyArray> {
    const res = await this.exec("DELETE", "/user/ratings/{itemType}/{itemId}", {
      ...opts,
      pathParams: { itemType, itemId },
    });
    return res.body as UserRatingsDataNoLinksEmptyArray;
  }

  /** `PUT /user/ratings/{itemType}/{itemId}/{itemRating}` — update one rating. */
  async updateUserRating(
    itemType: string,
    itemId: number,
    itemRating: number,
    opts: CallOptions = {}
  ): Promise<UserRatingsDataNoLinks> {
    const res = await this.exec("PUT", "/user/ratings/{itemType}/{itemId}/{itemRating}", {
      ...opts,
      pathParams: { itemType, itemId, itemRating },
    });
    return res.body as UserRatingsDataNoLinks;
  }

  private headersFor(opts: CallOptions, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (!HEADER_NAME.test(key)) {
        throw new Error(`Invalid header name: ${key}`);
      }
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const token = opts.token ?? this.token;
    if (token !== undefined && token.length > 0) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    if (opts.language !== undefined && opts.language.length > 0) {
      headers.set("Accept-Language", sanitizeHeaderValue(opts.language));
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async exec(
    method: string,
    path: string,
    opts: ExecOptions = {},
    query?: Record<string, QueryValue>
  ): Promise<RawResult> {
    const url = this.buildUrl(path, { ...query, ...opts.query }, opts.pathParams);
    const payload = opts.body === undefined ? undefined : JSON.stringify(sanitizeValue(opts.body));
    const secrets: readonly (string | undefined)[] = [this.token, this.apiKey, opts.token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.headersFor(opts, payload !== undefined);
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(`${message}: ${method} ${path}`, secrets));
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, secrets));
    }
    throw new Error(redactSecrets(`Request failed: ${method} ${path}`, secrets));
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
