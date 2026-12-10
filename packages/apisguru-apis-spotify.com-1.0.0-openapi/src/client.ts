/**
 * Zero-dependency TypeScript SDK for the Spotify Web API
 * (`apisguru-apis-spotify.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every one of the 88 operations of the OpenAPI document is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */

import { ENDPOINT_TABLE, type EndpointSpec, type HttpMethod } from "./endpoints";

export type { EndpointSpec, HttpMethod };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE;

/** JSON value produced by the Spotify Web API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** JSON object shorthand. */
export type JsonObject = { [key: string]: Json };

/** Raw (non-JSON) request payload, e.g. the JPEG playlist cover. */
export class RawBody {
  readonly raw: string;
  readonly contentType: string;

  constructor(raw: string, contentType: string) {
    this.raw = raw;
    this.contentType = contentType;
  }
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object accepted by {@link SpotifyClient.call}. */
export type QueryParams = Record<string, QueryValue>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Per-call options. */
export interface RequestOptions {
  /** Caller signal, forwarded to the underlying request. */
  signal?: AbortSignal;
  /** Overrides the client-wide timeout for this call. */
  timeoutMs?: number;
}

/** Constructor options for {@link SpotifyClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.spotify.com/v1`. */
  baseUrl?: string;
  /** Static headers merged into every request. */
  headers?: Record<string, string>;
  /** OAuth access token, or a sync/async provider used to refresh it. */
  token?: string | (() => string | Promise<string>);
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class SpotifyApiError extends Error {
  readonly status: number;
  readonly body: Json | string | undefined;
  readonly retryAfter: number | null;

  constructor(
    message: string,
    status: number,
    body: Json | string | undefined,
    retryAfter: number | null
  ) {
    super(message);
    this.name = "SpotifyApiError";
    this.status = status;
    this.body = body;
    this.retryAfter = retryAfter;
  }
}

/** Paging parameters shared by most list endpoints. */
export interface PageQuery {
  limit?: number;
  offset?: number;
}

/** Market filter shared by catalogue endpoints. */
export interface MarketQuery {
  market?: string;
}

/** Market plus paging. */
export interface MarketPageQuery extends PageQuery, MarketQuery {}

/** Device targeting shared by player endpoints. */
export interface DeviceQuery {
  device_id?: string;
}

/** Comma separated Spotify ID list. */
export interface IdsQuery {
  ids: string;
}

/** Field projection used by playlist reads. */
export interface FieldsQuery {
  fields?: string;
  additional_types?: string;
}

/** Playlist item listing parameters. */
export interface PlaylistItemsQuery extends PageQuery, FieldsQuery, MarketQuery {}

/** Recommendations parameters (seed values plus every tunable attribute). */
export interface RecommendationsQuery {
  seed_artists: string;
  seed_genres: string;
  seed_tracks: string;
  limit?: number;
  market?: string;
  [tuning: string]: string | number | undefined;
}

/** Search parameters. */
export interface SearchQuery {
  q: string;
  type: string | readonly string[];
  market?: string;
  limit?: number;
  offset?: number;
  include_external?: "audio";
}

/** Repeat mode accepted by the player. */
export type RepeatState = "track" | "context" | "off";

/** Follow target type. */
export type FollowType = "artist" | "user";

/** Top items selector. */
export type TopItemType = "artists" | "tracks";

const DEFAULT_BASE_URL = "https://api.spotify.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || /[/\\]/.test(raw) || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function readBody(response: Response): Promise<Json | string | undefined> {
  if (response.status === 204) {
    return undefined;
  }
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    return text;
  }
}

/**
 * Typed client for the Spotify Web API.
 *
 * @example
 * const client = new SpotifyClient({ token: process.env.SPOTIFY_TOKEN });
 * const album = await client.getAlbum("4aawyAB9vmqN3uQ7FjRGTy", { market: "ES" });
 */
export class SpotifyClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: object): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const filled = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const queryValue = value as QueryValue;
      if (queryValue !== undefined && queryValue !== null && queryValue !== "") {
        url.searchParams.set(key, String(queryValue));
      }
    }
    return url;
  }

  /** Typed JSON request used by every generated method. */
  call<T extends Json = Json>(
    method: HttpMethod,
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: object,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(method, path, pathParams, query, body, undefined, options);
  }

  /** Typed request with a non-JSON payload (e.g. `image/jpeg`). */
  callRaw<T extends Json = Json>(
    method: HttpMethod,
    path: string,
    pathParams: Record<string, PathValue>,
    query: object | undefined,
    body: RawBody,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(method, path, pathParams, query, undefined, body, options);
  }

  private async send<T extends Json>(
    method: HttpMethod,
    path: string,
    pathParams: Record<string, PathValue>,
    query: object | undefined,
    body: JsonObject | undefined,
    raw: RawBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          const resolved = typeof this.token === "function" ? await this.token() : this.token;
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(resolved)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (raw !== undefined) {
          headers.set("Content-Type", raw.contentType);
          init.body = raw.raw;
        } else if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = await readBody(response);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new SpotifyApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          this.retryAfter(response)
        );
      } catch (error) {
        if (error instanceof SpotifyApiError) {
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

  private retryAfter(response: Response): number | null {
    const raw = response.headers.get("Retry-After");
    if (raw === null) {
      return null;
    }
    const seconds = Number(raw);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = this.retryAfter(response);
    if (retryAfter !== null) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  // --- Albums -------------------------------------------------------------

  getMultipleAlbums(query: IdsQuery & MarketQuery): Promise<Json> {
    return this.call("GET", "/albums", {}, query);
  }

  getAlbum(id: string, query: MarketQuery = {}): Promise<Json> {
    return this.call("GET", "/albums/{id}", { id }, query);
  }

  getAlbumTracks(id: string, query: MarketPageQuery = {}): Promise<Json> {
    return this.call("GET", "/albums/{id}/tracks", { id }, query);
  }

  // --- Artists ------------------------------------------------------------

  getMultipleArtists(query: IdsQuery): Promise<Json> {
    return this.call("GET", "/artists", {}, query);
  }

  getArtist(id: string): Promise<Json> {
    return this.call("GET", "/artists/{id}", { id });
  }

  getArtistAlbums(
    id: string,
    query: MarketPageQuery & { include_groups?: string } = {}
  ): Promise<Json> {
    return this.call("GET", "/artists/{id}/albums", { id }, query);
  }

  getArtistRelatedArtists(id: string): Promise<Json> {
    return this.call("GET", "/artists/{id}/related-artists", { id });
  }

  getArtistTopTracks(id: string, query: MarketQuery = {}): Promise<Json> {
    return this.call("GET", "/artists/{id}/top-tracks", { id }, query);
  }

  // --- Tracks & audio -----------------------------------------------------

  getAudioAnalysis(id: string): Promise<Json> {
    return this.call("GET", "/audio-analysis/{id}", { id });
  }

  getAudioFeatures(query: IdsQuery): Promise<Json> {
    return this.call("GET", "/audio-features", {}, query);
  }

  getTrackAudioFeatures(id: string): Promise<Json> {
    return this.call("GET", "/audio-features/{id}", { id });
  }

  getMultipleTracks(query: IdsQuery & MarketQuery): Promise<Json> {
    return this.call("GET", "/tracks", {}, query);
  }

  getTrack(id: string, query: MarketQuery = {}): Promise<Json> {
    return this.call("GET", "/tracks/{id}", { id }, query);
  }

  // --- Audiobooks, chapters, episodes, shows -------------------------------

  getMultipleAudiobooks(query: IdsQuery & MarketQuery): Promise<Json> {
    return this.call("GET", "/audiobooks", {}, query);
  }

  getAudiobook(id: string, query: MarketQuery = {}): Promise<Json> {
    return this.call("GET", "/audiobooks/{id}", { id }, query);
  }

  getAudiobookChapters(id: string, query: MarketPageQuery = {}): Promise<Json> {
    return this.call("GET", "/audiobooks/{id}/chapters", { id }, query);
  }

  getMultipleChapters(query: IdsQuery & MarketQuery): Promise<Json> {
    return this.call("GET", "/chapters", {}, query);
  }

  getChapter(id: string, query: MarketQuery = {}): Promise<Json> {
    return this.call("GET", "/chapters/{id}", { id }, query);
  }

  getMultipleEpisodes(query: IdsQuery & MarketQuery): Promise<Json> {
    return this.call("GET", "/episodes", {}, query);
  }

  getEpisode(id: string, query: MarketQuery = {}): Promise<Json> {
    return this.call("GET", "/episodes/{id}", { id }, query);
  }

  getMultipleShows(query: IdsQuery & MarketQuery): Promise<Json> {
    return this.call("GET", "/shows", {}, query);
  }

  getShow(id: string, query: MarketQuery = {}): Promise<Json> {
    return this.call("GET", "/shows/{id}", { id }, query);
  }

  getShowEpisodes(id: string, query: MarketPageQuery = {}): Promise<Json> {
    return this.call("GET", "/shows/{id}/episodes", { id }, query);
  }

  // --- Browse -------------------------------------------------------------

  getCategories(query: PageQuery & { country?: string; locale?: string } = {}): Promise<Json> {
    return this.call("GET", "/browse/categories", {}, query);
  }

  getCategory(
    categoryId: string,
    query: { country?: string; locale?: string } = {}
  ): Promise<Json> {
    return this.call("GET", "/browse/categories/{category_id}", { category_id: categoryId }, query);
  }

  getCategoryPlaylists(
    categoryId: string,
    query: PageQuery & { country?: string } = {}
  ): Promise<Json> {
    return this.call(
      "GET",
      "/browse/categories/{category_id}/playlists",
      { category_id: categoryId },
      query
    );
  }

  getFeaturedPlaylists(
    query: PageQuery & { country?: string; locale?: string; timestamp?: string } = {}
  ): Promise<Json> {
    return this.call("GET", "/browse/featured-playlists", {}, query);
  }

  getNewReleases(query: PageQuery & { country?: string } = {}): Promise<Json> {
    return this.call("GET", "/browse/new-releases", {}, query);
  }

  getGenreSeeds(): Promise<Json> {
    return this.call("GET", "/recommendations/available-genre-seeds");
  }

  getAvailableMarkets(): Promise<Json> {
    return this.call("GET", "/markets");
  }

  getRecommendations(query: RecommendationsQuery): Promise<Json> {
    return this.call("GET", "/recommendations", {}, query);
  }

  search(query: SearchQuery): Promise<Json> {
    const type = Array.isArray(query.type) ? query.type.join(",") : query.type;
    return this.call("GET", "/search", {}, { ...query, type });
  }

  // --- Current user -------------------------------------------------------

  getCurrentUser(options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/me", {}, undefined, undefined, options);
  }

  getMyPlaylists(query: PageQuery = {}): Promise<Json> {
    return this.call("GET", "/me/playlists", {}, query);
  }

  getTopItems(type: TopItemType, query: PageQuery & { time_range?: string } = {}): Promise<Json> {
    return this.call("GET", "/me/top/{type}", { type }, query);
  }

  getUserProfile(userId: string): Promise<Json> {
    return this.call("GET", "/users/{user_id}", { user_id: userId });
  }

  getUserPlaylists(userId: string, query: PageQuery = {}): Promise<Json> {
    return this.call("GET", "/users/{user_id}/playlists", { user_id: userId }, query);
  }

  createPlaylist(userId: string, body: JsonObject): Promise<Json> {
    return this.call("POST", "/users/{user_id}/playlists", { user_id: userId }, undefined, body);
  }

  // --- Library ------------------------------------------------------------

  getSavedAlbums(query: MarketPageQuery = {}): Promise<Json> {
    return this.call("GET", "/me/albums", {}, query);
  }

  saveAlbums(query: IdsQuery, body?: JsonObject): Promise<void> {
    return this.call("PUT", "/me/albums", {}, query, body).then(() => undefined);
  }

  removeSavedAlbums(query: IdsQuery, body?: JsonObject): Promise<void> {
    return this.call("DELETE", "/me/albums", {}, query, body).then(() => undefined);
  }

  checkSavedAlbums(query: IdsQuery): Promise<boolean[]> {
    return this.call<boolean[]>("GET", "/me/albums/contains", {}, query);
  }

  getSavedAudiobooks(query: PageQuery = {}): Promise<Json> {
    return this.call("GET", "/me/audiobooks", {}, query);
  }

  saveAudiobooks(query: IdsQuery): Promise<void> {
    return this.call("PUT", "/me/audiobooks", {}, query).then(() => undefined);
  }

  removeSavedAudiobooks(query: IdsQuery): Promise<void> {
    return this.call("DELETE", "/me/audiobooks", {}, query).then(() => undefined);
  }

  checkSavedAudiobooks(query: IdsQuery): Promise<boolean[]> {
    return this.call<boolean[]>("GET", "/me/audiobooks/contains", {}, query);
  }

  getSavedEpisodes(query: MarketPageQuery = {}): Promise<Json> {
    return this.call("GET", "/me/episodes", {}, query);
  }

  saveEpisodes(query: IdsQuery, body?: JsonObject): Promise<void> {
    return this.call("PUT", "/me/episodes", {}, query, body).then(() => undefined);
  }

  removeSavedEpisodes(query: IdsQuery, body?: JsonObject): Promise<void> {
    return this.call("DELETE", "/me/episodes", {}, query, body).then(() => undefined);
  }

  checkSavedEpisodes(query: IdsQuery): Promise<boolean[]> {
    return this.call<boolean[]>("GET", "/me/episodes/contains", {}, query);
  }

  getSavedShows(query: PageQuery = {}): Promise<Json> {
    return this.call("GET", "/me/shows", {}, query);
  }

  saveShows(query: IdsQuery): Promise<void> {
    return this.call("PUT", "/me/shows", {}, query).then(() => undefined);
  }

  removeSavedShows(query: IdsQuery & MarketQuery): Promise<void> {
    return this.call("DELETE", "/me/shows", {}, query).then(() => undefined);
  }

  checkSavedShows(query: IdsQuery): Promise<boolean[]> {
    return this.call<boolean[]>("GET", "/me/shows/contains", {}, query);
  }

  getSavedTracks(query: MarketPageQuery = {}): Promise<Json> {
    return this.call("GET", "/me/tracks", {}, query);
  }

  saveTracks(query: IdsQuery, body?: JsonObject): Promise<void> {
    return this.call("PUT", "/me/tracks", {}, query, body).then(() => undefined);
  }

  removeSavedTracks(query: IdsQuery, body?: JsonObject): Promise<void> {
    return this.call("DELETE", "/me/tracks", {}, query, body).then(() => undefined);
  }

  checkSavedTracks(query: IdsQuery): Promise<boolean[]> {
    return this.call<boolean[]>("GET", "/me/tracks/contains", {}, query);
  }

  // --- Follow -------------------------------------------------------------

  getFollowedArtists(query: { type: "artist"; after?: string; limit?: number }): Promise<Json> {
    return this.call("GET", "/me/following", {}, query);
  }

  followArtistsUsers(query: { type: FollowType; ids: string }, body?: JsonObject): Promise<void> {
    return this.call("PUT", "/me/following", {}, query, body).then(() => undefined);
  }

  unfollowArtistsUsers(query: { type: FollowType; ids: string }, body?: JsonObject): Promise<void> {
    return this.call("DELETE", "/me/following", {}, query, body).then(() => undefined);
  }

  checkCurrentUserFollows(query: { type: FollowType; ids: string }): Promise<boolean[]> {
    return this.call<boolean[]>("GET", "/me/following/contains", {}, query);
  }

  // --- Player -------------------------------------------------------------

  getPlaybackState(query: MarketQuery & { additional_types?: string } = {}): Promise<Json> {
    return this.call("GET", "/me/player", {}, query);
  }

  transferPlayback(body: JsonObject): Promise<void> {
    return this.call("PUT", "/me/player", {}, undefined, body).then(() => undefined);
  }

  getCurrentlyPlayingTrack(
    query: MarketQuery & { additional_types?: string } = {}
  ): Promise<Json> {
    return this.call("GET", "/me/player/currently-playing", {}, query);
  }

  getAvailableDevices(): Promise<Json> {
    return this.call("GET", "/me/player/devices");
  }

  skipToNext(query: DeviceQuery = {}): Promise<void> {
    return this.call("POST", "/me/player/next", {}, query).then(() => undefined);
  }

  skipToPrevious(query: DeviceQuery = {}): Promise<void> {
    return this.call("POST", "/me/player/previous", {}, query).then(() => undefined);
  }

  pausePlayback(query: DeviceQuery = {}): Promise<void> {
    return this.call("PUT", "/me/player/pause", {}, query).then(() => undefined);
  }

  startPlayback(query: DeviceQuery = {}, body?: JsonObject): Promise<void> {
    return this.call("PUT", "/me/player/play", {}, query, body).then(() => undefined);
  }

  getQueue(): Promise<Json> {
    return this.call("GET", "/me/player/queue");
  }

  addToQueue(query: { uri: string } & DeviceQuery): Promise<void> {
    return this.call("POST", "/me/player/queue", {}, query).then(() => undefined);
  }

  getRecentlyPlayed(
    query: { limit?: number; after?: number; before?: number } = {}
  ): Promise<Json> {
    return this.call("GET", "/me/player/recently-played", {}, query);
  }

  setRepeatMode(query: { state: RepeatState } & DeviceQuery): Promise<void> {
    return this.call("PUT", "/me/player/repeat", {}, query).then(() => undefined);
  }

  seekToPosition(query: { position_ms: number } & DeviceQuery): Promise<void> {
    return this.call("PUT", "/me/player/seek", {}, query).then(() => undefined);
  }

  toggleShuffle(query: { state: boolean } & DeviceQuery): Promise<void> {
    return this.call("PUT", "/me/player/shuffle", {}, query).then(() => undefined);
  }

  setVolume(query: { volume_percent: number } & DeviceQuery): Promise<void> {
    return this.call("PUT", "/me/player/volume", {}, query).then(() => undefined);
  }

  // --- Playlists ----------------------------------------------------------

  getPlaylist(playlistId: string, query: MarketQuery & FieldsQuery = {}): Promise<Json> {
    return this.call("GET", "/playlists/{playlist_id}", { playlist_id: playlistId }, query);
  }

  changePlaylistDetails(playlistId: string, body: JsonObject): Promise<void> {
    return this.call(
      "PUT",
      "/playlists/{playlist_id}",
      { playlist_id: playlistId },
      undefined,
      body
    ).then(() => undefined);
  }

  followPlaylist(playlistId: string, body?: JsonObject): Promise<void> {
    return this.call(
      "PUT",
      "/playlists/{playlist_id}/followers",
      { playlist_id: playlistId },
      undefined,
      body
    ).then(() => undefined);
  }

  unfollowPlaylist(playlistId: string): Promise<void> {
    return this.call("DELETE", "/playlists/{playlist_id}/followers", {
      playlist_id: playlistId,
    }).then(() => undefined);
  }

  checkIfUsersFollowPlaylist(playlistId: string, query: IdsQuery): Promise<boolean[]> {
    return this.call<boolean[]>(
      "GET",
      "/playlists/{playlist_id}/followers/contains",
      { playlist_id: playlistId },
      query
    );
  }

  getPlaylistCover(playlistId: string): Promise<Json> {
    return this.call("GET", "/playlists/{playlist_id}/images", { playlist_id: playlistId });
  }

  uploadPlaylistCover(playlistId: string, jpegBase64: string): Promise<void> {
    return this.callRaw(
      "PUT",
      "/playlists/{playlist_id}/images",
      { playlist_id: playlistId },
      undefined,
      new RawBody(jpegBase64, "image/jpeg")
    ).then(() => undefined);
  }

  getPlaylistItems(playlistId: string, query: PlaylistItemsQuery = {}): Promise<Json> {
    return this.call("GET", "/playlists/{playlist_id}/tracks", { playlist_id: playlistId }, query);
  }

  addPlaylistItems(
    playlistId: string,
    query: { position?: number; uris?: string } = {},
    body?: JsonObject
  ): Promise<Json> {
    return this.call(
      "POST",
      "/playlists/{playlist_id}/tracks",
      { playlist_id: playlistId },
      query,
      body
    );
  }

  removePlaylistItems(playlistId: string, body: JsonObject): Promise<Json> {
    return this.call(
      "DELETE",
      "/playlists/{playlist_id}/tracks",
      { playlist_id: playlistId },
      undefined,
      body
    );
  }

  reorderOrReplacePlaylistItems(
    playlistId: string,
    query: { uris?: string } = {},
    body?: JsonObject
  ): Promise<Json> {
    return this.call(
      "PUT",
      "/playlists/{playlist_id}/tracks",
      { playlist_id: playlistId },
      query,
      body
    );
  }
}

/** Convenience factory mirroring `new SpotifyClient(options)`. */
export function createClient(options: ClientOptions = {}): SpotifyClient {
  return new SpotifyClient(options);
}
