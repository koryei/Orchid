/**
 * Zero-dependency TypeScript SDK for the Spotify Web API.
 *
 * Pure Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`, `AbortController`.
 * One compact route table drives the typed surface and the `SDK_ENDPOINTS` manifest, so
 * the runtime carries every route exactly once and 100% of the OpenAPI operations are covered.
 *
 * Hardened against hostile input: path parameters are traversal-checked after repeated
 * percent-decoding, header names/values are control-character checked, JSON payloads are
 * depth/node/key checked against prototype pollution, response bodies are size capped,
 * tokens are redacted from errors, and OAuth refresh is single-flight.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** JSON primitive value. */
export type JsonPrimitive = string | number | boolean | null;

/** Arbitrary JSON object. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Arbitrary JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

/** Decoded response body; `undefined` for empty (204) responses. */
export type Json = JsonValue | undefined;

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Parameter bag accepted by every operation method. */
export type Params = Readonly<Record<string, QueryValue>>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Low-level description of one API call. */
export interface OperationRequest {
  readonly method: string;
  readonly path: string;
  readonly params?: Params;
  readonly body?: JsonValue;
  readonly contentType?: string;
  readonly options?: RequestOptions;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in characters (default 8 MiB). */
  maxResponseBytes?: number;
  /** Single-flight OAuth refresh handler invoked once on `401`. */
  refreshAccessToken?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const BASE = "https://api.spotify.com/v1";
const RETRYABLE = [429, 500, 502, 503, 504];
const MAX_WAIT = 2_000;
const MAX_DEPTH = 64;
const MAX_NODES = 200_000;
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const UNSAFE_PATH = /[/\\:]|\.\.|^\.$/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function redact(text: string, secret: string | undefined): string {
  return secret === undefined || secret.length === 0 ? text : text.split(secret).join("[REDACTED]");
}

function setHeader(headers: Record<string, string>, name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.replace(CONTROL, "?")}`);
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  headers[name] = value;
}

/** Decode repeatedly so double- and triple-encoded traversal payloads cannot slip through. */
function decode(value: string): string {
  let current = value;
  for (let round = 0; round < 3 && /%[\da-f]{2}/i.test(current); round += 1) {
    try {
      current = decodeURIComponent(current);
    } catch {
      break;
    }
  }
  return current;
}

/**
 * Iteratively reject JSON that is too deep, too large, or carries prototype-polluting keys.
 * Iterative on purpose: a recursive walk would itself be a stack-overflow denial of service.
 */
function assertSafeJson(root: unknown): void {
  const stack: [unknown, number][] = [[root, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const [node, depth] = stack.pop() as [unknown, number];
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("JSON payload has too many values");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("JSON payload is nested too deeply");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push([item, depth + 1]);
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (UNSAFE_KEYS.includes(key)) {
          throw new Error(`Unsafe JSON key "${key}"`);
        }
        stack.push([value, depth + 1]);
      }
    }
  }
}

function parseBody(text: string, ok: boolean): Json {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Spotify Web API covering every OpenAPI operation. Each operation method
 * is bound in the constructor from the route table, so the runtime carries the routes only once.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const album = await client.getAnAlbum({ id: "4aawyAB9vmqN3uQ7FjRGTy" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private k: string | undefined;
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;
  private readonly m: number;
  private readonly f: FetchLike;
  private readonly g: (() => Promise<string>) | undefined;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? BASE).replace(/\/+$/, "");
    this.k = options.accessToken;
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.m = options.maxResponseBytes ?? 8 * 1024 * 1024;
    this.f = options.fetch ?? globalThis.fetch;
    this.g = options.refreshAccessToken;
    const bound = this as unknown as Record<string, (...args: never[]) => Promise<Json>>;
    for (const [method, path, operationId, code] of OPS) {
      const params = (code & 1) === 1;
      const body = (code & 2) === 2;
      const bodyIndex = params ? 1 : 0;
      bound[operationId.replace(/-(\w)/g, (_match, char: string) => char.toUpperCase())] = (...args: never[]) =>
        this.send({
          method,
          path,
          params: params ? (args[0] as Params | undefined) : undefined,
          body: body ? (args[bodyIndex] as JsonValue | undefined) : undefined,
          contentType: (code & 4) === 4 ? "image/jpeg" : undefined,
          options: args[body ? bodyIndex + 1 : params ? 1 : 0] as RequestOptions | undefined,
        });
    }
  }

  /** Build a URL for an endpoint, substituting path parameters and appending the rest as query. */
  buildUrl(path: string, params: Params = {}): URL {
    let resolved = path.startsWith("/") ? path : `/${path}`;
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) {
        continue;
      }
      const placeholder = `{${key}}`;
      const text = Array.isArray(value) ? value.join(",") : String(value);
      if (resolved.includes(placeholder)) {
        if (UNSAFE_PATH.test(decode(text)) || CONTROL.test(text)) {
          throw new Error(`Unsafe path parameter "${key}"`);
        }
        resolved = resolved.replace(placeholder, encodeURIComponent(text));
      } else {
        query.set(key, text);
      }
    }
    if (/\{[^}]+\}/.test(resolved)) {
      throw new Error(`Missing path parameter for ${path}`);
    }
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.search = query.toString();
    return url;
  }

  /** Execute one operation with retries, timeout, abort support and error decoding. */
  async send(request: OperationRequest): Promise<Json> {
    const { method, path, params, body, contentType, options } = request;
    const url = this.buildUrl(path, params);
    const httpMethod = method.toUpperCase();
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const payload =
      body === undefined
        ? undefined
        : contentType !== undefined && contentType !== "application/json"
          ? String(body)
          : JSON.stringify(body);
    let attempt = 0;
    let refreshed = false;

    while (attempt <= this.r) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const signal = options?.signal;
      const forwardAbort = (): void => controller.abort();
      if (signal) {
        if (signal.aborted) {
          controller.abort();
        } else {
          signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(this.h)) {
          setHeader(headers, key, value);
        }
        if (this.k !== undefined) {
          setHeader(headers, "Authorization", `Bearer ${this.k}`);
        }
        headers.Accept = "application/json";
        if (payload !== undefined) {
          headers["Content-Type"] = contentType ?? "application/json";
        }

        const response = await this.f(url, {
          method: httpMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const declared = Number(response.headers.get("Content-Length"));
        const raw = await response.text();
        if (declared > this.m || raw.length > this.m) {
          throw new ApiError(`Response body exceeds ${this.m} characters`, response.status, undefined);
        }
        const parsed = parseBody(redact(raw, this.k), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && !refreshed && this.g !== undefined) {
          refreshed = true;
          try {
            await this.refreshToken();
          } catch (refreshError) {
            const detail = refreshError instanceof Error ? refreshError.message : "unknown error";
            throw new ApiError(`Token refresh failed: ${redact(detail, this.k)}`, 401, undefined);
          }
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.r) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${httpMethod} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.r) {
          attempt += 1;
          await sleep(this.d * attempt);
          continue;
        }
        if (error instanceof Error) {
          const message = redact(error.message, this.k);
          if (message !== error.message) {
            throw new Error(message);
          }
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${httpMethod} ${path}`);
  }

  /**
   * Single-flight OAuth refresh: concurrent callers share one in-flight refresh promise so a
   * burst of 401s can never fire a refresh storm or leak a half-updated token.
   */
  private refreshToken(): Promise<string> {
    if (this.refresh !== null) {
      return this.refresh;
    }
    const provider = this.g;
    if (provider === undefined) {
      throw new Error("Token refresh is not configured");
    }
    const pending = provider().then((token) => {
      this.k = token;
      return token;
    });
    this.refresh = pending.finally(() => {
      this.refresh = null;
    });
    return this.refresh;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? Number.NaN : Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_WAIT);
    }
    return Math.min(this.d * 2 ** attempt, MAX_WAIT);
  }
}

/**
 * Typed operation surface bound from the route table at construction time. Parameter names are
 * abbreviated: `p` = parameter bag, `b` = JSON body, `o` = per-call options.
 */
export interface OrchidClient {
  getMultipleAlbums(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnAlbum(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnAlbumsTracks(p?: Params, o?: RequestOptions): Promise<Json>;
  getMultipleArtists(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnArtist(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnArtistsAlbums(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnArtistsRelatedArtists(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnArtistsTopTracks(p?: Params, o?: RequestOptions): Promise<Json>;
  getAudioAnalysis(p?: Params, o?: RequestOptions): Promise<Json>;
  getSeveralAudioFeatures(p?: Params, o?: RequestOptions): Promise<Json>;
  getAudioFeatures(p?: Params, o?: RequestOptions): Promise<Json>;
  getMultipleAudiobooks(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnAudiobook(p?: Params, o?: RequestOptions): Promise<Json>;
  getAudiobookChapters(p?: Params, o?: RequestOptions): Promise<Json>;
  getCategories(p?: Params, o?: RequestOptions): Promise<Json>;
  getACategory(p?: Params, o?: RequestOptions): Promise<Json>;
  getACategoriesPlaylists(p?: Params, o?: RequestOptions): Promise<Json>;
  getFeaturedPlaylists(p?: Params, o?: RequestOptions): Promise<Json>;
  getNewReleases(p?: Params, o?: RequestOptions): Promise<Json>;
  getSeveralChapters(p?: Params, o?: RequestOptions): Promise<Json>;
  getAChapter(p?: Params, o?: RequestOptions): Promise<Json>;
  getMultipleEpisodes(p?: Params, o?: RequestOptions): Promise<Json>;
  getAnEpisode(p?: Params, o?: RequestOptions): Promise<Json>;
  getAvailableMarkets(o?: RequestOptions): Promise<Json>;
  getCurrentUsersProfile(o?: RequestOptions): Promise<Json>;
  removeAlbumsUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getUsersSavedAlbums(p?: Params, o?: RequestOptions): Promise<Json>;
  saveAlbumsUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  checkUsersSavedAlbums(p?: Params, o?: RequestOptions): Promise<Json>;
  removeAudiobooksUser(p?: Params, o?: RequestOptions): Promise<Json>;
  getUsersSavedAudiobooks(p?: Params, o?: RequestOptions): Promise<Json>;
  saveAudiobooksUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  checkUsersSavedAudiobooks(p?: Params, o?: RequestOptions): Promise<Json>;
  removeEpisodesUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getUsersSavedEpisodes(p?: Params, o?: RequestOptions): Promise<Json>;
  saveEpisodesUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  checkUsersSavedEpisodes(p?: Params, o?: RequestOptions): Promise<Json>;
  unfollowArtistsUsers(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getFollowed(p?: Params, o?: RequestOptions): Promise<Json>;
  followArtistsUsers(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  checkCurrentUserFollows(p?: Params, o?: RequestOptions): Promise<Json>;
  getInformationAboutTheUsersCurrentPlayback(p?: Params, o?: RequestOptions): Promise<Json>;
  transferAUsersPlayback(b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getTheUsersCurrentlyPlayingTrack(p?: Params, o?: RequestOptions): Promise<Json>;
  getAUsersAvailableDevices(o?: RequestOptions): Promise<Json>;
  skipUsersPlaybackToNextTrack(p?: Params, o?: RequestOptions): Promise<Json>;
  pauseAUsersPlayback(p?: Params, o?: RequestOptions): Promise<Json>;
  startAUsersPlayback(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  skipUsersPlaybackToPreviousTrack(p?: Params, o?: RequestOptions): Promise<Json>;
  getQueue(o?: RequestOptions): Promise<Json>;
  addToQueue(p?: Params, o?: RequestOptions): Promise<Json>;
  getRecentlyPlayed(p?: Params, o?: RequestOptions): Promise<Json>;
  setRepeatModeOnUsersPlayback(p?: Params, o?: RequestOptions): Promise<Json>;
  seekToPositionInCurrentlyPlayingTrack(p?: Params, o?: RequestOptions): Promise<Json>;
  toggleShuffleForUsersPlayback(p?: Params, o?: RequestOptions): Promise<Json>;
  setVolumeForUsersPlayback(p?: Params, o?: RequestOptions): Promise<Json>;
  getAListOfCurrentUsersPlaylists(p?: Params, o?: RequestOptions): Promise<Json>;
  removeShowsUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getUsersSavedShows(p?: Params, o?: RequestOptions): Promise<Json>;
  saveShowsUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  checkUsersSavedShows(p?: Params, o?: RequestOptions): Promise<Json>;
  getUsersTopArtists(p?: Params, o?: RequestOptions): Promise<Json>;
  getUsersTopTracks(p?: Params, o?: RequestOptions): Promise<Json>;
  removeTracksUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getUsersSavedTracks(p?: Params, o?: RequestOptions): Promise<Json>;
  saveTracksUser(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  checkUsersSavedTracks(p?: Params, o?: RequestOptions): Promise<Json>;
  getPlaylist(p?: Params, o?: RequestOptions): Promise<Json>;
  changePlaylistDetails(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  unfollowPlaylist(p?: Params, o?: RequestOptions): Promise<Json>;
  followPlaylist(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  checkIfUserFollowsPlaylist(p?: Params, o?: RequestOptions): Promise<Json>;
  getPlaylistCover(p?: Params, o?: RequestOptions): Promise<Json>;
  uploadCustomPlaylistCover(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  removeTracksPlaylist(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getPlaylistsTracks(p?: Params, o?: RequestOptions): Promise<Json>;
  addTracksToPlaylist(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  reorderOrReplacePlaylistsTracks(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  getRecommendations(p?: Params, o?: RequestOptions): Promise<Json>;
  getRecommendationGenres(o?: RequestOptions): Promise<Json>;
  search(p?: Params, o?: RequestOptions): Promise<Json>;
  getMultipleShows(p?: Params, o?: RequestOptions): Promise<Json>;
  getAShow(p?: Params, o?: RequestOptions): Promise<Json>;
  getAShowsEpisodes(p?: Params, o?: RequestOptions): Promise<Json>;
  getSeveralTracks(p?: Params, o?: RequestOptions): Promise<Json>;
  getTrack(p?: Params, o?: RequestOptions): Promise<Json>;
  getUsersProfile(p?: Params, o?: RequestOptions): Promise<Json>;
  getListUsersPlaylists(p?: Params, o?: RequestOptions): Promise<Json>;
  createPlaylist(p?: Params, b?: JsonValue, o?: RequestOptions): Promise<Json>;
  searchItems(p?: Params, o?: RequestOptions): Promise<Json>;
}

/** `[method, path, operationId, argument-shape code]`. */
type Row = readonly [string, string, string, number];

/**
 * Compact route table, grouped per HTTP method. Each entry is `<code><operationId> /path`,
 * separated by `;`. The code is a bit mask over the arguments: `1` parameter bag first,
 * `2` JSON body, `4` raw `image/jpeg` body. So `0` = options only, `1` = params,
 * `2` = body, `3` = params + body, `7` = params + image body.
 */
const ROUTES: readonly (readonly [string, string])[] = [
  ["GET", "1get-multiple-albums /albums;1get-an-album /albums/{id};1get-an-albums-tracks /albums/{id}/tracks;1get-multiple-artists /artists;1get-an-artist /artists/{id};1get-an-artists-albums /artists/{id}/albums;1get-an-artists-related-artists /artists/{id}/related-artists;1get-an-artists-top-tracks /artists/{id}/top-tracks;1get-audio-analysis /audio-analysis/{id};1get-several-audio-features /audio-features;1get-audio-features /audio-features/{id};1get-multiple-audiobooks /audiobooks;1get-an-audiobook /audiobooks/{id};1get-audiobook-chapters /audiobooks/{id}/chapters;1get-categories /browse/categories;1get-a-category /browse/categories/{category_id};1get-a-categories-playlists /browse/categories/{category_id}/playlists;1get-featured-playlists /browse/featured-playlists;1get-new-releases /browse/new-releases;1get-several-chapters /chapters;1get-a-chapter /chapters/{id};1get-multiple-episodes /episodes;1get-an-episode /episodes/{id};0get-available-markets /markets;0get-current-users-profile /me;1get-users-saved-albums /me/albums;1check-users-saved-albums /me/albums/contains;1get-users-saved-audiobooks /me/audiobooks;1check-users-saved-audiobooks /me/audiobooks/contains;1get-users-saved-episodes /me/episodes;1check-users-saved-episodes /me/episodes/contains;1get-followed /me/following;1check-current-user-follows /me/following/contains;1get-information-about-the-users-current-playback /me/player;1get-the-users-currently-playing-track /me/player/currently-playing;0get-a-users-available-devices /me/player/devices;0get-queue /me/player/queue;1get-recently-played /me/player/recently-played;1get-a-list-of-current-users-playlists /me/playlists;1get-users-saved-shows /me/shows;1check-users-saved-shows /me/shows/contains;1get-users-top-artists /me/top/artists;1get-users-top-tracks /me/top/tracks;1get-users-saved-tracks /me/tracks;1check-users-saved-tracks /me/tracks/contains;1get-playlist /playlists/{playlist_id};1check-if-user-follows-playlist /playlists/{playlist_id}/followers/contains;1get-playlist-cover /playlists/{playlist_id}/images;1get-playlists-tracks /playlists/{playlist_id}/tracks;1get-recommendations /recommendations;0get-recommendation-genres /recommendations/available-genre-seeds;1search /search;1get-multiple-shows /shows;1get-a-show /shows/{id};1get-a-shows-episodes /shows/{id}/episodes;1get-several-tracks /tracks;1get-track /tracks/{id};1get-users-profile /users/{user_id};1get-list-users-playlists /users/{user_id}/playlists;"],
  ["POST", "1skip-users-playback-to-next-track /me/player/next;1add-to-queue /me/player/queue;1skip-users-playback-to-previous-track /me/player/previous;3add-tracks-to-playlist /playlists/{playlist_id}/tracks;3create-playlist /users/{user_id}/playlists;"],
  ["PUT", "3save-albums-user /me/albums;1save-audiobooks-user /me/audiobooks;3save-episodes-user /me/episodes;3follow-artists-users /me/following;2transfer-a-users-playback /me/player;1pause-a-users-playback /me/player/pause;3start-a-users-playback /me/player/play;1set-repeat-mode-on-users-playback /me/player/repeat;1seek-to-position-in-currently-playing-track /me/player/seek;1toggle-shuffle-for-users-playback /me/player/shuffle;1set-volume-for-users-playback /me/player/volume;3save-shows-user /me/shows;3save-tracks-user /me/tracks;3change-playlist-details /playlists/{playlist_id};3follow-playlist /playlists/{playlist_id}/followers;7upload-custom-playlist-cover /playlists/{playlist_id}/images;3reorder-or-replace-playlists-tracks /playlists/{playlist_id}/tracks;"],
  ["DELETE", "3remove-albums-user /me/albums;1remove-audiobooks-user /me/audiobooks;3remove-episodes-user /me/episodes;3unfollow-artists-users /me/following;1unfollow-playlist /playlists/{playlist_id}/followers;3remove-tracks-playlist /playlists/{playlist_id}/tracks;3remove-shows-user /me/shows;3remove-tracks-user /me/tracks;"],
];

const OPS: readonly Row[] = ROUTES.flatMap(([method, routes]) =>
  routes
    .split(";")
    .filter((entry) => entry.length > 0)
    .map((entry): Row => {
      const space = entry.indexOf(" ");
      return [method, entry.slice(space + 1), entry.slice(1, space), Number(entry.charAt(0))];
    })
);

/** Every operation of the Spotify Web API. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Alias of {@link OrchidClient.search} kept for call sites using the previous spelling. */
OrchidClient.prototype.searchItems = function searchItems(
  this: OrchidClient,
  params?: Params,
  options?: RequestOptions
): Promise<Json> {
  return this.search(params, options);
};
