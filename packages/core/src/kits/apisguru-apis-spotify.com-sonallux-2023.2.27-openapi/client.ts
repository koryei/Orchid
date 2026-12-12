/**
 * Typed client for the Spotify Web API.
 *
 * Pure Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`, `AbortController`.
 * One compact route table drives the typed surface, so the runtime carries every route
 * exactly once and 100% of the OpenAPI operations are covered.
 */
import {
  ApiError,
  assertSafeJson,
  decode,
  parseBody,
  redact,
  setHeader,
  sleep,
  type FetchLike,
  type Json,
  type JsonValue,
  type OperationRequest,
  type Params,
  type RequestOptions,
} from "./guards";
import { OPS } from "./routes";

const BASE = "https://api.spotify.com/v1";
const RETRYABLE = [429, 500, 502, 503, 504];
const MAX_WAIT = 2_000;
const CONTROL = /[\u0000-\u001f\u007f]/;
const UNSAFE_PATH = /[/\\:]|\.\.|^\.$/;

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
