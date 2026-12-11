/**
 * Zero-dependency TypeScript SDK for TheTVDB API v3.
 *
 * Every operation exists once in the compact ROUTE_TEXT table as
 * `name|METHOD|path|query`; path parameters are derived from the path template,
 * methods are generated from the table and dispatch through one shared request
 * pipeline, so parity and typing survive while the minified bundle stays tiny.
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

const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];
const CRLF = /[\r\n\u0000]/;
const CONTROL = /[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const HOSTILE_HEADER = /[\r\n\u0000-\u001F\u007F]/;
const TOKEN_PATTERN = /Bear(?:er)?\s+[A-Za-z0-9._~+/=-]+/g;
const ESCAPES: Record<string, string> = { "/": "%2F", "\\": "%5C", "?": "%3F", "#": "%23" };
const PARAMS = /\{([^}]+)\}/g;
const PATH_UNSAFE = /[/\\?#]/g;

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Validate a header value and return it unchanged. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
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
  if (isObject(value)) {
    for (const [key, entry] of Object.entries(value)) {
      if (UNSAFE_KEYS.includes(key)) {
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

interface Route {
  readonly method: string;
  readonly path: string;
  readonly query?: string;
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

/** `name|METHOD|path|query`; `query` is `*` (spread object) or `q:<param>`. */
const ROUTE_TEXT =
  "getEpisode|GET|/episodes/{id};getLanguages|GET|/languages;getLanguage|GET|/languages/{id};" +
  "login|POST|/login;getMovie|GET|/movies/{id};getMovieUpdates|GET|/movieupdates|q:since;" +
  "refreshToken|GET|/refresh_token;searchSeries|GET|/search/series|*;" +
  "getSearchSeriesParams|GET|/search/series/params;getSeries|GET|/series/{id};" +
  "headSeries|HEAD|/series/{id};getSeriesActors|GET|/series/{id}/actors;" +
  "getSeriesEpisodes|GET|/series/{id}/episodes|q:page;querySeriesEpisodes|GET|/series/{id}/episodes/query|*;" +
  "getSeriesEpisodesQueryParams|GET|/series/{id}/episodes/query/params;" +
  "getSeriesEpisodesSummary|GET|/series/{id}/episodes/summary;filterSeries|GET|/series/{id}/filter|q:keys;" +
  "getSeriesFilterParams|GET|/series/{id}/filter/params;getSeriesImages|GET|/series/{id}/images;" +
  "querySeriesImages|GET|/series/{id}/images/query|*;" +
  "getSeriesImagesQueryParams|GET|/series/{id}/images/query/params;" +
  "getUpdatedQuery|GET|/updated/query|*;getUpdatedQueryParams|GET|/updated/query/params;" +
  "getUser|GET|/user;getUserFavorites|GET|/user/favorites;deleteUserFavorite|DELETE|/user/favorites/{id};" +
  "addUserFavorite|PUT|/user/favorites/{id};getUserRatings|GET|/user/ratings;" +
  "queryUserRatings|GET|/user/ratings/query|q:itemType;getUserRatingsQueryParams|GET|/user/ratings/query/params;" +
  "deleteUserRating|DELETE|/user/ratings/{itemType}/{itemId};" +
  "updateUserRating|PUT|/user/ratings/{itemType}/{itemId}/{itemRating}";

const TABLE: Record<string, Route> = {};
for (const entry of ROUTE_TEXT.split(";")) {
  const [name, method, path, query] = entry.split("|");
  if (name && method && path) {
    TABLE[name] = { method, path, query };
  }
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
    this.baseUrl = options.baseUrl ?? "https://api.thetvdb.com";
    this.fetchImpl = options.fetch ?? fetch;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.defaultHeaders = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 250;
  }

  /** Build a fully qualified, origin-locked URL for a route. */
  buildUrl(path: string, query?: Record<string, QueryValue>, params?: Record<string, string | number>): URL {
    const url = new URL(params ? fillPath(path, params) : path, this.baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (UNSAFE_KEYS.includes(key)) {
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
  async send<T>(method: string, path: string, opts: CallOptions & Extra = {}): Promise<{ status: number; headers: Headers; body: T }> {
    const url = this.buildUrl(path, opts.query, opts.params);
    const token = opts.token ?? this.token;
    const headers = new Headers();
    const merged = { Accept: "application/json", ...this.defaultHeaders, ...opts.headers };
    for (const [name, value] of Object.entries(merged)) {
      if (HOSTILE_HEADER.test(name)) {
        throw new Error("Invalid header name");
      }
      headers.set(name, sanitizeHeaderValue(value));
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
      if ([429, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
        const seconds = Number(response.headers.get("Retry-After"));
        await wait(Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : this.baseDelayMs * 2 ** attempt);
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

  /**
   * Map positional arguments onto a route: leading values fill the `{param}`
   * placeholders in path order, then the declared query slot, then options.
   */
  async run(name: string, args: readonly unknown[]): Promise<unknown> {
    const route = TABLE[name];
    if (!route) {
      throw new Error(`Unknown route: ${name}`);
    }
    let index = 0;
    const params: Record<string, string | number> = {};
    for (const match of route.path.matchAll(PARAMS)) {
      const value = args[index];
      if (value === undefined || isObject(value)) {
        break;
      }
      params[match[1] ?? ""] = value as string | number;
      index += 1;
    }
    let query: Record<string, QueryValue> | undefined;
    const slot = args[index];
    if (route.query === "*" && isObject(slot)) {
      query = slot as Record<string, QueryValue>;
      index += 1;
    } else if (route.query) {
      query = { [route.query.slice(2)]: slot as QueryValue };
      index += 1;
    }
    const last = args.at(-1);
    const result = await this.send(route.method, route.path, {
      ...(isObject(last) && index < args.length ? (last as CallOptions) : {}),
      params,
      query,
    });
    return result.body;
  }

  /** Adopt a freshly issued token so later calls authenticate with it. */
  private adopt(token: Token | null | undefined): Token | undefined {
    if (token?.token) {
      this.token = token.token;
    }
    return token ?? undefined;
  }

  /** Exchange API key and credentials for a JWT token and adopt it. */
  async login(auth: Auth = {}, opts: CallOptions = {}): Promise<Token> {
    sanitizeValue(auth);
    const body = { apikey: auth.apikey ?? this.apiKey, username: auth.username, userkey: auth.userkey };
    const result = await this.send<Token | null>("POST", TABLE.login?.path ?? "/login", { ...opts, body });
    return this.adopt(result.body) ?? {};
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
    const promise = this.send<Token | null>("GET", TABLE.refreshToken?.path ?? "/refresh_token", opts)
      .then((result) => this.adopt(result.body) ?? {})
      .finally(() => {
        if (this.refreshInFlight?.promise === promise) {
          this.refreshInFlight = null;
        }
      });
    this.refreshInFlight = { key, promise };
    return promise;
  }

  /** Header-only probe: returns status and lower-cased headers, no body. */
  async headSeries(id: number, opts: CallOptions = {}): Promise<ResponseMeta> {
    const result = await this.send<unknown>("HEAD", TABLE.headSeries?.path ?? "/series/{id}", { ...opts, params: { id } });
    const headers: Record<string, string> = {};
    result.headers.forEach((value, key) => {
      headers[key] = value;
    });
    return { status: result.status, headers };
  }
}

const proto = OrchidClient.prototype as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
for (const name of Object.keys(TABLE)) {
  if (!["login", "refreshToken", "headSeries"].includes(name)) {
    proto[name] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
      return this.run(name, args);
    };
  }
}

/** Create an {@link OrchidClient} with the given options. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = Object.entries(TABLE).map(([operationId, route]) => ({
  method: route.method,
  path: route.path,
  operationId,
}));

/**
 * Typed surface of the generated methods. Declarations only: the runtime
 * implementations are attached to the prototype from the route table above.
 */
export interface OrchidClient {
  getEpisode(id: number, opts?: CallOptions): Promise<EpisodeRecordData>;
  getLanguages(opts?: CallOptions): Promise<LanguageData>;
  getLanguage(id: string | number, opts?: CallOptions): Promise<Language>;
  getMovie(id: number, opts?: CallOptions): Promise<Movie>;
  getMovieUpdates(since: string, opts?: CallOptions): Promise<UpdatedMovies>;
  searchSeries(params?: SeriesSearchParams, opts?: CallOptions): Promise<SeriesSearchResults>;
  getSearchSeriesParams(opts?: CallOptions): Promise<EpisodeDataQueryParams>;
  getSeries(id: number, opts?: CallOptions): Promise<SeriesData>;
  getSeriesActors(id: number, opts?: CallOptions): Promise<SeriesActors>;
  getSeriesEpisodes(id: number, page?: string, opts?: CallOptions): Promise<SeriesEpisodes>;
  querySeriesEpisodes(id: number, params?: SeriesEpisodesQueryParamsInput, opts?: CallOptions): Promise<SeriesEpisodesQuery>;
  getSeriesEpisodesQueryParams(id: number, opts?: CallOptions): Promise<SeriesEpisodesQueryParams>;
  getSeriesEpisodesSummary(id: number, opts?: CallOptions): Promise<SeriesEpisodesSummary>;
  filterSeries(id: number, keys: string, opts?: CallOptions): Promise<SeriesData>;
  getSeriesFilterParams(id: number, opts?: CallOptions): Promise<FilterKeys>;
  getSeriesImages(id: number, opts?: CallOptions): Promise<SeriesImagesCounts>;
  querySeriesImages(id: number, params?: SeriesImagesQueryParamsInput, opts?: CallOptions): Promise<SeriesImageQueryResults>;
  getSeriesImagesQueryParams(id: number, opts?: CallOptions): Promise<SeriesImagesQueryParams>;
  getUpdatedQuery(params: UpdatedQueryParams, opts?: CallOptions): Promise<UpdateData>;
  getUpdatedQueryParams(opts?: CallOptions): Promise<UpdateDataQueryParams>;
  getUser(opts?: CallOptions): Promise<UserData>;
  getUserFavorites(opts?: CallOptions): Promise<UserFavoritesData>;
  deleteUserFavorite(id: number, opts?: CallOptions): Promise<UserFavoritesData>;
  addUserFavorite(id: number, opts?: CallOptions): Promise<UserFavoritesData>;
  getUserRatings(opts?: CallOptions): Promise<UserRatingsData>;
  queryUserRatings(itemType?: string, opts?: CallOptions): Promise<UserRatingsData>;
  getUserRatingsQueryParams(opts?: CallOptions): Promise<UserRatingsQueryParams>;
  deleteUserRating(itemType: string, itemId: number, opts?: CallOptions): Promise<UserRatingsDataNoLinksEmptyArray>;
  updateUserRating(itemType: string, itemId: number, itemRating: number, opts?: CallOptions): Promise<UserRatingsDataNoLinks>;
}
