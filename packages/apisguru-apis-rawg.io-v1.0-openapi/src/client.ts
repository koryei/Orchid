/**
 * Zero-dependency TypeScript SDK for the RAWG Video Games Database API
 * (`apisguru-apis-rawg.io-v1.0-openapi`).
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
  { method: "GET", path: "/creator-roles", operationId: "creator-roles_list" },
  { method: "GET", path: "/creators", operationId: "creators_list" },
  { method: "GET", path: "/creators/{id}", operationId: "creators_read" },
  { method: "GET", path: "/developers", operationId: "developers_list" },
  { method: "GET", path: "/developers/{id}", operationId: "developers_read" },
  { method: "GET", path: "/games", operationId: "games_list" },
  { method: "GET", path: "/games/{game_pk}/additions", operationId: "games_additions_list" },
  {
    method: "GET",
    path: "/games/{game_pk}/development-team",
    operationId: "games_development-team_list",
  },
  { method: "GET", path: "/games/{game_pk}/game-series", operationId: "games_game-series_list" },
  { method: "GET", path: "/games/{game_pk}/parent-games", operationId: "games_parent-games_list" },
  { method: "GET", path: "/games/{game_pk}/screenshots", operationId: "games_screenshots_list" },
  { method: "GET", path: "/games/{game_pk}/stores", operationId: "games_stores_list" },
  { method: "GET", path: "/games/{id}", operationId: "games_read" },
  { method: "GET", path: "/games/{id}/achievements", operationId: "games_achievements_read" },
  { method: "GET", path: "/games/{id}/movies", operationId: "games_movies_read" },
  { method: "GET", path: "/games/{id}/reddit", operationId: "games_reddit_read" },
  { method: "GET", path: "/games/{id}/suggested", operationId: "games_suggested_read" },
  { method: "GET", path: "/games/{id}/twitch", operationId: "games_twitch_read" },
  { method: "GET", path: "/games/{id}/youtube", operationId: "games_youtube_read" },
  { method: "GET", path: "/genres", operationId: "genres_list" },
  { method: "GET", path: "/genres/{id}", operationId: "genres_read" },
  { method: "GET", path: "/platforms", operationId: "platforms_list" },
  { method: "GET", path: "/platforms/lists/parents", operationId: "platforms_lists_parents_list" },
  { method: "GET", path: "/platforms/{id}", operationId: "platforms_read" },
  { method: "GET", path: "/publishers", operationId: "publishers_list" },
  { method: "GET", path: "/publishers/{id}", operationId: "publishers_read" },
  { method: "GET", path: "/stores", operationId: "stores_list" },
  { method: "GET", path: "/stores/{id}", operationId: "stores_read" },
  { method: "GET", path: "/tags", operationId: "tags_list" },
  { method: "GET", path: "/tags/{id}", operationId: "tags_read" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Map of query parameter names to values. */
export type Query = Record<string, QueryValue>;

/** Django REST Framework pagination envelope used by every list endpoint. */
export interface Paginated<T> {
  readonly count: number;
  readonly next: string | null;
  readonly previous: string | null;
  readonly results: readonly T[];
}

/** Shared shape of the API's resource representations. */
export interface Resource {
  readonly id?: number;
  readonly name?: string;
  readonly slug?: string;
  readonly games_count?: number;
  readonly image?: string | null;
  readonly image_background?: string;
  readonly description?: string;
  readonly domain?: string | null;
  readonly language?: string;
  readonly year_start?: number | null;
  readonly year_end?: number | null;
  readonly updated?: string;
}

/** A creator position/job (`/creator-roles`). */
export type Position = Resource;

/** A person credited in games (`/creators`). */
export interface Person extends Resource {
  readonly rating?: string;
  readonly rating_top?: number;
  readonly reviews_count?: number;
}

/** A developer or publisher (`/developers`, `/publishers`). */
export type Company = Resource;

/** A genre (`/genres`). */
export type Genre = Resource;

/** A platform (`/platforms`). */
export interface Platform extends Resource {
  readonly platforms?: readonly Platform[];
}

/** A storefront (`/stores`). */
export type Store = Resource;

/** A tag (`/tags`). */
export type Tag = Resource;

/** A game platform entry. */
export interface GamePlatformEntry {
  readonly platform?: { readonly id?: number; readonly name?: string; readonly slug?: string };
  readonly released_at?: string | null;
  readonly requirements?: { readonly minimum?: string; readonly recommended?: string } | null;
}

/** A game (`/games`). */
export interface Game extends Resource {
  readonly rating?: number;
  readonly rating_top?: number;
  readonly metacritic?: number | null;
  readonly released?: string;
  readonly tba?: boolean;
  readonly added?: number;
  readonly playtime?: number;
  readonly suggestions_count?: number;
  readonly platforms?: readonly GamePlatformEntry[];
  readonly esrb_rating?: { readonly id?: number; readonly name?: string; readonly slug?: string } | null;
}

/** A screenshot (`/games/{game_pk}/screenshots`). */
export interface ScreenShot {
  readonly id?: number;
  readonly image?: string;
  readonly hidden?: boolean;
  readonly width?: number;
  readonly height?: number;
}

/** A store link for a game (`/games/{game_pk}/stores`). */
export interface GameStoreFull {
  readonly id?: number;
  readonly game_id?: string;
  readonly store_id?: string;
  readonly url: string;
}

/** A development team member (`/games/{game_pk}/development-team`). */
export type GamePersonList = Resource;

/** An achievement (`/games/{id}/achievements`). */
export interface ParentAchievement {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  readonly image?: string;
  readonly percent?: string;
}

/** A trailer (`/games/{id}/movies`). */
export interface Movie {
  readonly id?: number;
  readonly name?: string;
  readonly preview?: string;
  readonly data?: Record<string, unknown>;
}

/** A Reddit post (`/games/{id}/reddit`). */
export interface Reddit {
  readonly id?: number;
  readonly name?: string;
  readonly text?: string;
  readonly url?: string;
  readonly username?: string;
  readonly username_url?: string;
  readonly image?: string;
  readonly created?: string;
}

/** A Twitch stream (`/games/{id}/twitch`). */
export interface Twitch {
  readonly id?: number;
  readonly name?: string;
  readonly external_id?: number;
  readonly description?: string;
  readonly language?: string;
  readonly thumbnail?: string;
  readonly view_count?: number;
  readonly published?: string;
  readonly created?: string;
}

/** A YouTube video (`/games/{id}/youtube`). */
export interface Youtube {
  readonly id?: number;
  readonly name?: string;
  readonly external_id?: string;
  readonly channel_id?: string;
  readonly channel_title?: string;
  readonly description?: string;
  readonly thumbnails?: Record<string, unknown>;
  readonly view_count?: number;
  readonly like_count?: number;
  readonly dislike_count?: number;
  readonly favorite_count?: number;
  readonly comments_count?: number;
  readonly created?: string;
}

/** Query parameters accepted by every paginated list endpoint. */
export interface PageQuery {
  readonly [key: string]: QueryValue;
  readonly page?: number;
  readonly page_size?: number;
}

/** Query parameters accepted by endpoints supporting `ordering`. */
export interface OrderedQuery extends PageQuery {
  readonly ordering?: string;
}

/** Full filter surface of `GET /games`. */
export interface GamesQuery extends PageQuery {
  readonly search?: string;
  readonly search_precise?: boolean;
  readonly search_exact?: boolean;
  readonly parent_platforms?: string;
  readonly platforms?: string;
  readonly stores?: string;
  readonly developers?: string;
  readonly publishers?: string;
  readonly genres?: string;
  readonly tags?: string;
  readonly creators?: string;
  readonly dates?: string;
  readonly updated?: string;
  readonly platforms_count?: number;
  readonly metacritic?: string;
  readonly exclude_collection?: number;
  readonly exclude_additions?: boolean;
  readonly exclude_parents?: boolean;
  readonly exclude_game_series?: boolean;
  readonly exclude_stores?: string;
  readonly ordering?: string;
}

/** Constructor options for {@link RawgClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter on every request. */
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

const DEFAULT_BASE_URL = "https://api.rawg.io/api";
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

/** Encode one path segment, rejecting traversal sequences. */
function segment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Invalid path segment: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function serializeQuery(query: Query): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const flat = Array.isArray(value) ? value.join(",") : value;
    search.set(key, String(flat));
  }
  return search;
}

/**
 * Typed client for the RAWG Video Games Database API.
 *
 * @example
 * const client = new RawgClient({ apiKey: process.env.RAWG_API_KEY });
 * const games = await client.gamesList({ search: "witcher" });
 */
export class RawgClient {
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
  buildUrl(path: string, query: Query = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const search = serializeQuery(query);
    if (this.apiKey !== undefined && this.apiKey !== "" && !search.has("key")) {
      search.set("key", this.apiKey);
    }
    const serialized = search.toString();
    if (serialized.length > 0) {
      url.search = serialized;
    }
    return url;
  }

  /** `GET /creator-roles` — list creator positions (jobs). */
  creatorRolesList(query: PageQuery = {}, options: RequestOptions = {}): Promise<Paginated<Position>> {
    return this.get("/creator-roles", query, options);
  }

  /** `GET /creators` — list game creators. */
  creatorsList(query: PageQuery = {}, options: RequestOptions = {}): Promise<Paginated<Person>> {
    return this.get("/creators", query, options);
  }

  /** `GET /creators/{id}` — creator details. */
  creatorsRead(id: string | number, options: RequestOptions = {}): Promise<Person> {
    return this.get(`/creators/${segment(id)}`, {}, options);
  }

  /** `GET /developers` — list game developers. */
  developersList(query: PageQuery = {}, options: RequestOptions = {}): Promise<Paginated<Company>> {
    return this.get("/developers", query, options);
  }

  /** `GET /developers/{id}` — developer details. */
  developersRead(id: string | number, options: RequestOptions = {}): Promise<Company> {
    return this.get(`/developers/${segment(id)}`, {}, options);
  }

  /** `GET /games` — list games with the full filter surface. */
  gamesList(query: GamesQuery = {}, options: RequestOptions = {}): Promise<Paginated<Game>> {
    return this.get("/games", query, options);
  }

  /** `GET /games/{game_pk}/additions` — DLCs, GOTY editions and companion apps. */
  gamesAdditionsList(
    gamePk: string | number,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<Paginated<Game>> {
    return this.get(`/games/${segment(gamePk)}/additions`, query, options);
  }

  /** `GET /games/{game_pk}/development-team` — individual development team members. */
  gamesDevelopmentTeamList(
    gamePk: string | number,
    query: OrderedQuery = {},
    options: RequestOptions = {}
  ): Promise<Paginated<GamePersonList>> {
    return this.get(`/games/${segment(gamePk)}/development-team`, query, options);
  }

  /** `GET /games/{game_pk}/game-series` — games in the same series. */
  gamesGameSeriesList(
    gamePk: string | number,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<Paginated<Game>> {
    return this.get(`/games/${segment(gamePk)}/game-series`, query, options);
  }

  /** `GET /games/{game_pk}/parent-games` — parent games for DLCs and editions. */
  gamesParentGamesList(
    gamePk: string | number,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<Paginated<Game>> {
    return this.get(`/games/${segment(gamePk)}/parent-games`, query, options);
  }

  /** `GET /games/{game_pk}/screenshots` — screenshots for the game. */
  gamesScreenshotsList(
    gamePk: string | number,
    query: OrderedQuery = {},
    options: RequestOptions = {}
  ): Promise<Paginated<ScreenShot>> {
    return this.get(`/games/${segment(gamePk)}/screenshots`, query, options);
  }

  /** `GET /games/{game_pk}/stores` — store links that sell the game. */
  gamesStoresList(
    gamePk: string | number,
    query: OrderedQuery = {},
    options: RequestOptions = {}
  ): Promise<Paginated<GameStoreFull>> {
    return this.get(`/games/${segment(gamePk)}/stores`, query, options);
  }

  /** `GET /games/{id}` — game details by id or slug. */
  gamesRead(id: string | number, options: RequestOptions = {}): Promise<Game> {
    return this.get(`/games/${segment(id)}`, {}, options);
  }

  /** `GET /games/{id}/achievements` — achievements for the game. */
  gamesAchievementsRead(id: string | number, options: RequestOptions = {}): Promise<ParentAchievement> {
    return this.get(`/games/${segment(id)}/achievements`, {}, options);
  }

  /** `GET /games/{id}/movies` — game trailers. */
  gamesMoviesRead(id: string | number, options: RequestOptions = {}): Promise<Movie> {
    return this.get(`/games/${segment(id)}/movies`, {}, options);
  }

  /** `GET /games/{id}/reddit` — recent posts from the game subreddit. */
  gamesRedditRead(id: string | number, options: RequestOptions = {}): Promise<Reddit> {
    return this.get(`/games/${segment(id)}/reddit`, {}, options);
  }

  /** `GET /games/{id}/suggested` — visually similar games. */
  gamesSuggestedRead(id: string | number, options: RequestOptions = {}): Promise<Game> {
    return this.get(`/games/${segment(id)}/suggested`, {}, options);
  }

  /** `GET /games/{id}/twitch` — Twitch streams for the game. */
  gamesTwitchRead(id: string | number, options: RequestOptions = {}): Promise<Twitch> {
    return this.get(`/games/${segment(id)}/twitch`, {}, options);
  }

  /** `GET /games/{id}/youtube` — YouTube videos for the game. */
  gamesYoutubeRead(id: string | number, options: RequestOptions = {}): Promise<Youtube> {
    return this.get(`/games/${segment(id)}/youtube`, {}, options);
  }

  /** `GET /genres` — list video game genres. */
  genresList(query: OrderedQuery = {}, options: RequestOptions = {}): Promise<Paginated<Genre>> {
    return this.get("/genres", query, options);
  }

  /** `GET /genres/{id}` — genre details. */
  genresRead(id: string | number, options: RequestOptions = {}): Promise<Genre> {
    return this.get(`/genres/${segment(id)}`, {}, options);
  }

  /** `GET /platforms` — list video game platforms. */
  platformsList(query: OrderedQuery = {}, options: RequestOptions = {}): Promise<Paginated<Platform>> {
    return this.get("/platforms", query, options);
  }

  /** `GET /platforms/lists/parents` — list parent platforms. */
  platformsListsParentsList(
    query: OrderedQuery = {},
    options: RequestOptions = {}
  ): Promise<Paginated<Platform>> {
    return this.get("/platforms/lists/parents", query, options);
  }

  /** `GET /platforms/{id}` — platform details. */
  platformsRead(id: string | number, options: RequestOptions = {}): Promise<Platform> {
    return this.get(`/platforms/${segment(id)}`, {}, options);
  }

  /** `GET /publishers` — list video game publishers. */
  publishersList(query: PageQuery = {}, options: RequestOptions = {}): Promise<Paginated<Company>> {
    return this.get("/publishers", query, options);
  }

  /** `GET /publishers/{id}` — publisher details. */
  publishersRead(id: string | number, options: RequestOptions = {}): Promise<Company> {
    return this.get(`/publishers/${segment(id)}`, {}, options);
  }

  /** `GET /stores` — list video game storefronts. */
  storesList(query: OrderedQuery = {}, options: RequestOptions = {}): Promise<Paginated<Store>> {
    return this.get("/stores", query, options);
  }

  /** `GET /stores/{id}` — store details. */
  storesRead(id: string | number, options: RequestOptions = {}): Promise<Store> {
    return this.get(`/stores/${segment(id)}`, {}, options);
  }

  /** `GET /tags` — list tags. */
  tagsList(query: PageQuery = {}, options: RequestOptions = {}): Promise<Paginated<Tag>> {
    return this.get("/tags", query, options);
  }

  /** `GET /tags/{id}` — tag details. */
  tagsRead(id: string | number, options: RequestOptions = {}): Promise<Tag> {
    return this.get(`/tags/${segment(id)}`, {}, options);
  }

  private async get<T>(path: string, query: Query, options: RequestOptions): Promise<T> {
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

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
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

/** Convenience factory mirroring `new RawgClient(options)`. */
export function createClient(options: ClientOptions = {}): RawgClient {
  return new RawgClient(options);
}
