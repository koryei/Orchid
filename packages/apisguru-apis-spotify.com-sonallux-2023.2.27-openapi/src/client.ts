/**
 * Zero-dependency TypeScript SDK for the Spotify Web API
 * (`apisguru-apis-spotify.com-sonallux-2023.2.27-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 * One compact route table drives both the typed operation surface and the `SDK_ENDPOINTS` manifest,
 * which covers 100% of the OpenAPI operations.
 *
 * Hostile input handling: path parameters are traversal-checked after repeated percent-decoding,
 * header names/values are CRLF and NUL checked, JSON payloads are depth/node/key checked against
 * prototype pollution, response bodies are size capped, access tokens are redacted from every
 * error message, and OAuth token refresh is single-flight so concurrent 401s never race.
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

/** Shorthand for the parameter bag accepted by every operation method. */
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

const DEFAULT_BASE_URL = "https://api.spotify.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_JSON_DEPTH = 64;
const MAX_JSON_NODES = 200_000;
const UNSAFE_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE_PATH_CHARS = /[/\\:]|\.\.|^\.$|[\u0000-\u001f\u007f]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const REDACTED = "[REDACTED]";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function redactSecrets(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return text;
  }
  return text.split(secret).join(REDACTED);
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name.replace(CONTROL_CHARS, "?")}`);
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value) || value.includes("\u0000")) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function assertSafePathValue(name: string, value: string): string {
  if (UNSAFE_PATH_CHARS.test(fullyDecode(value))) {
    throw new Error(`Unsafe path parameter "${name}"`);
  }
  return value;
}

/**
 * Iteratively reject JSON that is too deep, too large, or carries prototype-polluting keys.
 * Iterative on purpose: a recursive walk would itself be a stack-overflow denial of service.
 */
function assertSafeJson(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("JSON payload has too many values");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("JSON payload is nested too deeply");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (UNSAFE_JSON_KEYS.has(key)) {
          throw new Error(`Unsafe JSON key "${key}"`);
        }
        stack.push({ node: record[key], depth: depth + 1 });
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
 * Typed client for the Spotify Web API covering every OpenAPI operation. Each operation method is
 * bound in the constructor from the route table, so the runtime carries the routes only once.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const album = await client.getAnAlbum({ id: "4aawyAB9vmqN3uQ7FjRGTy" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshAccessToken: (() => Promise<string>) | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshAccessToken = options.refreshAccessToken;
    const bound = this as unknown as Record<string, (...args: never[]) => Promise<Json>>;
    for (const op of OPS) {
      const hasParams = op.code === 1 || op.code === 2 || op.code === 4;
      const hasBody = op.code >= 2;
      const bodyIndex = hasParams ? 1 : 0;
      bound[op.name] = (...args: never[]) =>
        this.send({
          method: op.method,
          path: op.path,
          params: hasParams ? (args[0] as Params | undefined) : undefined,
          body: hasBody ? (args[bodyIndex] as JsonValue | undefined) : undefined,
          contentType: op.code === 4 ? "image/jpeg" : undefined,
          options: args[hasBody ? bodyIndex + 1 : hasParams ? 1 : 0] as RequestOptions | undefined,
        });
    }
  }

  /** Build a URL for an endpoint, substituting path parameters and appending the rest as query. */
  buildUrl(path: string, params: Params = {}): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    let resolved = relative;
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) {
        continue;
      }
      const placeholder = `{${key}}`;
      const text = Array.isArray(value) ? value.join(",") : String(value);
      if (resolved.includes(placeholder)) {
        resolved = resolved.split(placeholder).join(encodeURIComponent(assertSafePathValue(key, text)));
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
    query.forEach((value, key) => {
      url.searchParams.set(key, value);
    });
    return url;
  }

  /** Execute one operation with retries, timeout, abort support and error decoding. */
  async send(request: OperationRequest): Promise<Json> {
    const { method, path, params, body, contentType, options } = request;
    const url = this.buildUrl(path, params);
    const upperMethod = method.toUpperCase();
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
    let lastError: unknown = null;

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options?.signal) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", contentType ?? "application/json");
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const declared = Number(response.headers.get("Content-Length") ?? Number.NaN);
        if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
          throw new ApiError(`Response body exceeds ${this.maxResponseBytes} characters`, response.status, undefined);
        }
        const raw = await response.text();
        if (raw.length > this.maxResponseBytes) {
          throw new ApiError(`Response body exceeds ${this.maxResponseBytes} characters`, response.status, undefined);
        }
        const text = redactSecrets(raw, this.accessToken);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && !refreshed && this.refreshAccessToken !== undefined) {
          refreshed = true;
          try {
            await this.refreshToken();
          } catch (refreshError) {
            const detail = refreshError instanceof Error ? refreshError.message : "unknown error";
            throw new ApiError(`Token refresh failed: ${redactSecrets(detail, this.accessToken)}`, 401, undefined);
          }
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw this.redactError(error);
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.redactError(lastError);
    }
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  /**
   * Single-flight OAuth refresh: concurrent callers share one in-flight refresh promise so a
   * burst of 401s can never fire a refresh storm or leak a half-updated token.
   */
  private refreshToken(): Promise<string> {
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const provider = this.refreshAccessToken;
    if (provider === undefined) {
      throw new Error("Token refresh is not configured");
    }
    const pending = provider().then((token) => {
      this.accessToken = token;
      return token;
    });
    this.refreshInFlight = pending.finally(() => {
      this.refreshInFlight = null;
    });
    return this.refreshInFlight;
  }

  private redactError(error: unknown): unknown {
    if (error instanceof Error) {
      const message = redactSecrets(error.message, this.accessToken);
      if (message !== error.message) {
        return new Error(message);
      }
    }
    return error;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? Number.NaN : Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs * 2 ** attempt, MAX_RETRY_DELAY_MS);
  }
}

/** Typed operation surface bound from the route table at construction time. */
export interface OrchidClient {
  /** `GET /albums` (get-multiple-albums) */
  getMultipleAlbums(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /albums/{id}` (get-an-album) */
  getAnAlbum(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /albums/{id}/tracks` (get-an-albums-tracks) */
  getAnAlbumsTracks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /artists` (get-multiple-artists) */
  getMultipleArtists(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /artists/{id}` (get-an-artist) */
  getAnArtist(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /artists/{id}/albums` (get-an-artists-albums) */
  getAnArtistsAlbums(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /artists/{id}/related-artists` (get-an-artists-related-artists) */
  getAnArtistsRelatedArtists(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /artists/{id}/top-tracks` (get-an-artists-top-tracks) */
  getAnArtistsTopTracks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /audio-analysis/{id}` (get-audio-analysis) */
  getAudioAnalysis(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /audio-features` (get-several-audio-features) */
  getSeveralAudioFeatures(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /audio-features/{id}` (get-audio-features) */
  getAudioFeatures(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /audiobooks` (get-multiple-audiobooks) */
  getMultipleAudiobooks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /audiobooks/{id}` (get-an-audiobook) */
  getAnAudiobook(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /audiobooks/{id}/chapters` (get-audiobook-chapters) */
  getAudiobookChapters(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /browse/categories` (get-categories) */
  getCategories(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /browse/categories/{category_id}` (get-a-category) */
  getACategory(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /browse/categories/{category_id}/playlists` (get-a-categories-playlists) */
  getACategoriesPlaylists(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /browse/featured-playlists` (get-featured-playlists) */
  getFeaturedPlaylists(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /browse/new-releases` (get-new-releases) */
  getNewReleases(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /chapters` (get-several-chapters) */
  getSeveralChapters(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /chapters/{id}` (get-a-chapter) */
  getAChapter(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /episodes` (get-multiple-episodes) */
  getMultipleEpisodes(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /episodes/{id}` (get-an-episode) */
  getAnEpisode(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /markets` (get-available-markets) */
  getAvailableMarkets(options?: RequestOptions): Promise<Json>;
  /** `GET /me` (get-current-users-profile) */
  getCurrentUsersProfile(options?: RequestOptions): Promise<Json>;
  /** `DELETE /me/albums` (remove-albums-user) */
  removeAlbumsUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/albums` (get-users-saved-albums) */
  getUsersSavedAlbums(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/albums` (save-albums-user) */
  saveAlbumsUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/albums/contains` (check-users-saved-albums) */
  checkUsersSavedAlbums(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `DELETE /me/audiobooks` (remove-audiobooks-user) */
  removeAudiobooksUser(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/audiobooks` (get-users-saved-audiobooks) */
  getUsersSavedAudiobooks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/audiobooks` (save-audiobooks-user) */
  saveAudiobooksUser(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/audiobooks/contains` (check-users-saved-audiobooks) */
  checkUsersSavedAudiobooks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `DELETE /me/episodes` (remove-episodes-user) */
  removeEpisodesUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/episodes` (get-users-saved-episodes) */
  getUsersSavedEpisodes(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/episodes` (save-episodes-user) */
  saveEpisodesUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/episodes/contains` (check-users-saved-episodes) */
  checkUsersSavedEpisodes(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `DELETE /me/following` (unfollow-artists-users) */
  unfollowArtistsUsers(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/following` (get-followed) */
  getFollowed(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/following` (follow-artists-users) */
  followArtistsUsers(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/following/contains` (check-current-user-follows) */
  checkCurrentUserFollows(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/player` (get-information-about-the-users-current-playback) */
  getInformationAboutTheUsersCurrentPlayback(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/player` (transfer-a-users-playback) */
  transferAUsersPlayback(body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/player/currently-playing` (get-the-users-currently-playing-track) */
  getTheUsersCurrentlyPlayingTrack(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/player/devices` (get-a-users-available-devices) */
  getAUsersAvailableDevices(options?: RequestOptions): Promise<Json>;
  /** `POST /me/player/next` (skip-users-playback-to-next-track) */
  skipUsersPlaybackToNextTrack(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/player/pause` (pause-a-users-playback) */
  pauseAUsersPlayback(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/player/play` (start-a-users-playback) */
  startAUsersPlayback(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `POST /me/player/previous` (skip-users-playback-to-previous-track) */
  skipUsersPlaybackToPreviousTrack(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/player/queue` (get-queue) */
  getQueue(options?: RequestOptions): Promise<Json>;
  /** `POST /me/player/queue` (add-to-queue) */
  addToQueue(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/player/recently-played` (get-recently-played) */
  getRecentlyPlayed(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/player/repeat` (set-repeat-mode-on-users-playback) */
  setRepeatModeOnUsersPlayback(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/player/seek` (seek-to-position-in-currently-playing-track) */
  seekToPositionInCurrentlyPlayingTrack(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/player/shuffle` (toggle-shuffle-for-users-playback) */
  toggleShuffleForUsersPlayback(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/player/volume` (set-volume-for-users-playback) */
  setVolumeForUsersPlayback(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/playlists` (get-a-list-of-current-users-playlists) */
  getAListOfCurrentUsersPlaylists(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `DELETE /me/shows` (remove-shows-user) */
  removeShowsUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/shows` (get-users-saved-shows) */
  getUsersSavedShows(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/shows` (save-shows-user) */
  saveShowsUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/shows/contains` (check-users-saved-shows) */
  checkUsersSavedShows(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/top/artists` (get-users-top-artists) */
  getUsersTopArtists(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /me/top/tracks` (get-users-top-tracks) */
  getUsersTopTracks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `DELETE /me/tracks` (remove-tracks-user) */
  removeTracksUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/tracks` (get-users-saved-tracks) */
  getUsersSavedTracks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /me/tracks` (save-tracks-user) */
  saveTracksUser(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /me/tracks/contains` (check-users-saved-tracks) */
  checkUsersSavedTracks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /playlists/{playlist_id}` (get-playlist) */
  getPlaylist(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /playlists/{playlist_id}` (change-playlist-details) */
  changePlaylistDetails(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `DELETE /playlists/{playlist_id}/followers` (unfollow-playlist) */
  unfollowPlaylist(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /playlists/{playlist_id}/followers` (follow-playlist) */
  followPlaylist(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /playlists/{playlist_id}/followers/contains` (check-if-user-follows-playlist) */
  checkIfUserFollowsPlaylist(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /playlists/{playlist_id}/images` (get-playlist-cover) */
  getPlaylistCover(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `PUT /playlists/{playlist_id}/images` (upload-custom-playlist-cover) */
  uploadCustomPlaylistCover(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `DELETE /playlists/{playlist_id}/tracks` (remove-tracks-playlist) */
  removeTracksPlaylist(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /playlists/{playlist_id}/tracks` (get-playlists-tracks) */
  getPlaylistsTracks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `POST /playlists/{playlist_id}/tracks` (add-tracks-to-playlist) */
  addTracksToPlaylist(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `PUT /playlists/{playlist_id}/tracks` (reorder-or-replace-playlists-tracks) */
  reorderOrReplacePlaylistsTracks(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
  /** `GET /recommendations` (get-recommendations) */
  getRecommendations(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /recommendations/available-genre-seeds` (get-recommendation-genres) */
  getRecommendationGenres(options?: RequestOptions): Promise<Json>;
  /** `GET /search` (search) */
  search(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /shows` (get-multiple-shows) */
  getMultipleShows(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /shows/{id}` (get-a-show) */
  getAShow(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /shows/{id}/episodes` (get-a-shows-episodes) */
  getAShowsEpisodes(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /tracks` (get-several-tracks) */
  getSeveralTracks(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /tracks/{id}` (get-track) */
  getTrack(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /users/{user_id}` (get-users-profile) */
  getUsersProfile(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `GET /users/{user_id}/playlists` (get-list-users-playlists) */
  getListUsersPlaylists(params?: Params, options?: RequestOptions): Promise<Json>;
  /** `POST /users/{user_id}/playlists` (create-playlist) */
  createPlaylist(params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json>;
}

interface Operation extends EndpointSpec {
  readonly name: string;
  readonly code: number;
}

/**
 * Compact route table. Entries are `<code><operationId> /path`, separated by `;`, grouped per HTTP
 * method (`G` GET, `P` POST, `U` PUT, `D` DELETE). The argument shape code is `0` options only,
 * `1` params + options, `2` params + body + options, `3` body + options, and `4` params + body
 * (`image/jpeg`) + options.
 */
const ROUTES: Readonly<Record<string, string>> = {
  G: "1get-multiple-albums /albums;1get-an-album /albums/{id};1get-an-albums-tracks /albums/{id}/tracks;1get-multiple-artists /artists;1get-an-artist /artists/{id};1get-an-artists-albums /artists/{id}/albums;1get-an-artists-related-artists /artists/{id}/related-artists;1get-an-artists-top-tracks /artists/{id}/top-tracks;1get-audio-analysis /audio-analysis/{id};1get-several-audio-features /audio-features;1get-audio-features /audio-features/{id};1get-multiple-audiobooks /audiobooks;1get-an-audiobook /audiobooks/{id};1get-audiobook-chapters /audiobooks/{id}/chapters;1get-categories /browse/categories;1get-a-category /browse/categories/{category_id};1get-a-categories-playlists /browse/categories/{category_id}/playlists;1get-featured-playlists /browse/featured-playlists;1get-new-releases /browse/new-releases;1get-several-chapters /chapters;1get-a-chapter /chapters/{id};1get-multiple-episodes /episodes;1get-an-episode /episodes/{id};0get-available-markets /markets;0get-current-users-profile /me;1get-users-saved-albums /me/albums;1check-users-saved-albums /me/albums/contains;1get-users-saved-audiobooks /me/audiobooks;1check-users-saved-audiobooks /me/audiobooks/contains;1get-users-saved-episodes /me/episodes;1check-users-saved-episodes /me/episodes/contains;1get-followed /me/following;1check-current-user-follows /me/following/contains;1get-information-about-the-users-current-playback /me/player;1get-the-users-currently-playing-track /me/player/currently-playing;0get-a-users-available-devices /me/player/devices;0get-queue /me/player/queue;1get-recently-played /me/player/recently-played;1get-a-list-of-current-users-playlists /me/playlists;1get-users-saved-shows /me/shows;1check-users-saved-shows /me/shows/contains;1get-users-top-artists /me/top/artists;1get-users-top-tracks /me/top/tracks;1get-users-saved-tracks /me/tracks;1check-users-saved-tracks /me/tracks/contains;1get-playlist /playlists/{playlist_id};1check-if-user-follows-playlist /playlists/{playlist_id}/followers/contains;1get-playlist-cover /playlists/{playlist_id}/images;1get-playlists-tracks /playlists/{playlist_id}/tracks;1get-recommendations /recommendations;0get-recommendation-genres /recommendations/available-genre-seeds;1search /search;1get-multiple-shows /shows;1get-a-show /shows/{id};1get-a-shows-episodes /shows/{id}/episodes;1get-several-tracks /tracks;1get-track /tracks/{id};1get-users-profile /users/{user_id};1get-list-users-playlists /users/{user_id}/playlists;",
  P: "1skip-users-playback-to-next-track /me/player/next;1add-to-queue /me/player/queue;1skip-users-playback-to-previous-track /me/player/previous;2add-tracks-to-playlist /playlists/{playlist_id}/tracks;2create-playlist /users/{user_id}/playlists;",
  U: "2save-albums-user /me/albums;1save-audiobooks-user /me/audiobooks;2save-episodes-user /me/episodes;2follow-artists-users /me/following;3transfer-a-users-playback /me/player;1pause-a-users-playback /me/player/pause;2start-a-users-playback /me/player/play;1set-repeat-mode-on-users-playback /me/player/repeat;1seek-to-position-in-currently-playing-track /me/player/seek;1toggle-shuffle-for-users-playback /me/player/shuffle;1set-volume-for-users-playback /me/player/volume;2save-shows-user /me/shows;2save-tracks-user /me/tracks;2change-playlist-details /playlists/{playlist_id};2follow-playlist /playlists/{playlist_id}/followers;4upload-custom-playlist-cover /playlists/{playlist_id}/images;2reorder-or-replace-playlists-tracks /playlists/{playlist_id}/tracks;",
  D: "2remove-albums-user /me/albums;1remove-audiobooks-user /me/audiobooks;2remove-episodes-user /me/episodes;2unfollow-artists-users /me/following;1unfollow-playlist /playlists/{playlist_id}/followers;2remove-tracks-playlist /playlists/{playlist_id}/tracks;2remove-shows-user /me/shows;2remove-tracks-user /me/tracks;",
};

const METHODS: Readonly<Record<string, string>> = { G: "GET", P: "POST", U: "PUT", D: "DELETE" };

const OPS: readonly Operation[] = Object.keys(METHODS).flatMap((group) =>
  (ROUTES[group] ?? "")
    .split(";")
    .filter((entry) => entry.length > 0)
    .map((entry) => {
      const space = entry.indexOf(" ");
      const operationId = entry.slice(1, space);
      return {
        method: METHODS[group] ?? group,
        code: Number(entry.charAt(0)),
        operationId,
        name: operationId.replace(/-(\w)/g, (_match, char: string) => char.toUpperCase()),
        path: entry.slice(space + 1),
      };
    })
);

/** Every operation of the Spotify Web API. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Alias of {@link OrchidClient.search} kept for the `search` OpenAPI operation name. */
export interface OrchidClient {
  searchItems(params?: Params, options?: RequestOptions): Promise<Json>;
}

/**
 * Alias of {@link OrchidClient.search}: the OpenAPI operation is named `search`, and the SDK also
 * exposes the previous `searchItems` spelling so existing call sites keep working.
 */
OrchidClient.prototype.searchItems = function searchItems(
  this: OrchidClient,
  params?: Params,
  options?: RequestOptions
): Promise<Json> {
  return this.search(params, options);
};
