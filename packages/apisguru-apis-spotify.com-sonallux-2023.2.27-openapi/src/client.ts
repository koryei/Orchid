/**
 * Zero-dependency TypeScript SDK for the Spotify Web API
 * (`apisguru-apis-spotify.com-sonallux-2023.2.27-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 * `SDK_ENDPOINTS` (declared at the bottom of this module) covers 100% of the OpenAPI operations.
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
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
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
  if (/[\r\n]/.test(value) || value.includes("\u0000")) {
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
  const decoded = fullyDecode(value);
  const unsafe =
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("..") ||
    decoded === "." ||
    decoded.includes(":") ||
    CONTROL_CHARS.test(decoded);
  if (unsafe) {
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
 * Typed client for the Spotify Web API covering every OpenAPI operation.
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

  private op(method: string, path: string, params?: Params, body?: JsonValue, options?: RequestOptions): Promise<Json> {
    return this.send({ method, path, params, body, options });
  }

  /** `GET /albums` (get-multiple-albums) */
  getMultipleAlbums(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/albums", params, undefined, options);
  }

  /** `GET /albums/{id}` (get-an-album) */
  getAnAlbum(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/albums/{id}", params, undefined, options);
  }

  /** `GET /albums/{id}/tracks` (get-an-albums-tracks) */
  getAnAlbumsTracks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/albums/{id}/tracks", params, undefined, options);
  }

  /** `GET /artists` (get-multiple-artists) */
  getMultipleArtists(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/artists", params, undefined, options);
  }

  /** `GET /artists/{id}` (get-an-artist) */
  getAnArtist(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/artists/{id}", params, undefined, options);
  }

  /** `GET /artists/{id}/albums` (get-an-artists-albums) */
  getAnArtistsAlbums(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/artists/{id}/albums", params, undefined, options);
  }

  /** `GET /artists/{id}/related-artists` (get-an-artists-related-artists) */
  getAnArtistsRelatedArtists(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/artists/{id}/related-artists", params, undefined, options);
  }

  /** `GET /artists/{id}/top-tracks` (get-an-artists-top-tracks) */
  getAnArtistsTopTracks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/artists/{id}/top-tracks", params, undefined, options);
  }

  /** `GET /audio-analysis/{id}` (get-audio-analysis) */
  getAudioAnalysis(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/audio-analysis/{id}", params, undefined, options);
  }

  /** `GET /audio-features` (get-several-audio-features) */
  getSeveralAudioFeatures(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/audio-features", params, undefined, options);
  }

  /** `GET /audio-features/{id}` (get-audio-features) */
  getAudioFeatures(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/audio-features/{id}", params, undefined, options);
  }

  /** `GET /audiobooks` (get-multiple-audiobooks) */
  getMultipleAudiobooks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/audiobooks", params, undefined, options);
  }

  /** `GET /audiobooks/{id}` (get-an-audiobook) */
  getAnAudiobook(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/audiobooks/{id}", params, undefined, options);
  }

  /** `GET /audiobooks/{id}/chapters` (get-audiobook-chapters) */
  getAudiobookChapters(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/audiobooks/{id}/chapters", params, undefined, options);
  }

  /** `GET /browse/categories` (get-categories) */
  getCategories(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/browse/categories", params, undefined, options);
  }

  /** `GET /browse/categories/{category_id}` (get-a-category) */
  getACategory(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/browse/categories/{category_id}", params, undefined, options);
  }

  /** `GET /browse/categories/{category_id}/playlists` (get-a-categories-playlists) */
  getACategoriesPlaylists(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/browse/categories/{category_id}/playlists", params, undefined, options);
  }

  /** `GET /browse/featured-playlists` (get-featured-playlists) */
  getFeaturedPlaylists(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/browse/featured-playlists", params, undefined, options);
  }

  /** `GET /browse/new-releases` (get-new-releases) */
  getNewReleases(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/browse/new-releases", params, undefined, options);
  }

  /** `GET /chapters` (get-several-chapters) */
  getSeveralChapters(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/chapters", params, undefined, options);
  }

  /** `GET /chapters/{id}` (get-a-chapter) */
  getAChapter(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/chapters/{id}", params, undefined, options);
  }

  /** `GET /episodes` (get-multiple-episodes) */
  getMultipleEpisodes(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/episodes", params, undefined, options);
  }

  /** `GET /episodes/{id}` (get-an-episode) */
  getAnEpisode(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/episodes/{id}", params, undefined, options);
  }

  /** `GET /markets` (get-available-markets) */
  getAvailableMarkets(options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/markets", undefined, undefined, options);
  }

  /** `GET /me` (get-current-users-profile) */
  getCurrentUsersProfile(options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me", undefined, undefined, options);
  }

  /** `DELETE /me/albums` (remove-albums-user) */
  removeAlbumsUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/me/albums", params, body, options);
  }

  /** `GET /me/albums` (get-users-saved-albums) */
  getUsersSavedAlbums(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/albums", params, undefined, options);
  }

  /** `PUT /me/albums` (save-albums-user) */
  saveAlbumsUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/albums", params, body, options);
  }

  /** `GET /me/albums/contains` (check-users-saved-albums) */
  checkUsersSavedAlbums(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/albums/contains", params, undefined, options);
  }

  /** `DELETE /me/audiobooks` (remove-audiobooks-user) */
  removeAudiobooksUser(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/me/audiobooks", params, undefined, options);
  }

  /** `GET /me/audiobooks` (get-users-saved-audiobooks) */
  getUsersSavedAudiobooks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/audiobooks", params, undefined, options);
  }

  /** `PUT /me/audiobooks` (save-audiobooks-user) */
  saveAudiobooksUser(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/audiobooks", params, undefined, options);
  }

  /** `GET /me/audiobooks/contains` (check-users-saved-audiobooks) */
  checkUsersSavedAudiobooks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/audiobooks/contains", params, undefined, options);
  }

  /** `DELETE /me/episodes` (remove-episodes-user) */
  removeEpisodesUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/me/episodes", params, body, options);
  }

  /** `GET /me/episodes` (get-users-saved-episodes) */
  getUsersSavedEpisodes(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/episodes", params, undefined, options);
  }

  /** `PUT /me/episodes` (save-episodes-user) */
  saveEpisodesUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/episodes", params, body, options);
  }

  /** `GET /me/episodes/contains` (check-users-saved-episodes) */
  checkUsersSavedEpisodes(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/episodes/contains", params, undefined, options);
  }

  /** `DELETE /me/following` (unfollow-artists-users) */
  unfollowArtistsUsers(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/me/following", params, body, options);
  }

  /** `GET /me/following` (get-followed) */
  getFollowed(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/following", params, undefined, options);
  }

  /** `PUT /me/following` (follow-artists-users) */
  followArtistsUsers(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/following", params, body, options);
  }

  /** `GET /me/following/contains` (check-current-user-follows) */
  checkCurrentUserFollows(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/following/contains", params, undefined, options);
  }

  /** `GET /me/player` (get-information-about-the-users-current-playback) */
  getInformationAboutTheUsersCurrentPlayback(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/player", params, undefined, options);
  }

  /** `PUT /me/player` (transfer-a-users-playback) */
  transferAUsersPlayback(body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/player", undefined, body, options);
  }

  /** `GET /me/player/currently-playing` (get-the-users-currently-playing-track) */
  getTheUsersCurrentlyPlayingTrack(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/player/currently-playing", params, undefined, options);
  }

  /** `GET /me/player/devices` (get-a-users-available-devices) */
  getAUsersAvailableDevices(options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/player/devices", undefined, undefined, options);
  }

  /** `POST /me/player/next` (skip-users-playback-to-next-track) */
  skipUsersPlaybackToNextTrack(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("POST", "/me/player/next", params, undefined, options);
  }

  /** `PUT /me/player/pause` (pause-a-users-playback) */
  pauseAUsersPlayback(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/player/pause", params, undefined, options);
  }

  /** `PUT /me/player/play` (start-a-users-playback) */
  startAUsersPlayback(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/player/play", params, body, options);
  }

  /** `POST /me/player/previous` (skip-users-playback-to-previous-track) */
  skipUsersPlaybackToPreviousTrack(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("POST", "/me/player/previous", params, undefined, options);
  }

  /** `GET /me/player/queue` (get-queue) */
  getQueue(options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/player/queue", undefined, undefined, options);
  }

  /** `POST /me/player/queue` (add-to-queue) */
  addToQueue(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("POST", "/me/player/queue", params, undefined, options);
  }

  /** `GET /me/player/recently-played` (get-recently-played) */
  getRecentlyPlayed(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/player/recently-played", params, undefined, options);
  }

  /** `PUT /me/player/repeat` (set-repeat-mode-on-users-playback) */
  setRepeatModeOnUsersPlayback(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/player/repeat", params, undefined, options);
  }

  /** `PUT /me/player/seek` (seek-to-position-in-currently-playing-track) */
  seekToPositionInCurrentlyPlayingTrack(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/player/seek", params, undefined, options);
  }

  /** `PUT /me/player/shuffle` (toggle-shuffle-for-users-playback) */
  toggleShuffleForUsersPlayback(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/player/shuffle", params, undefined, options);
  }

  /** `PUT /me/player/volume` (set-volume-for-users-playback) */
  setVolumeForUsersPlayback(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/player/volume", params, undefined, options);
  }

  /** `GET /me/playlists` (get-a-list-of-current-users-playlists) */
  getAListOfCurrentUsersPlaylists(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/playlists", params, undefined, options);
  }

  /** `DELETE /me/shows` (remove-shows-user) */
  removeShowsUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/me/shows", params, body, options);
  }

  /** `GET /me/shows` (get-users-saved-shows) */
  getUsersSavedShows(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/shows", params, undefined, options);
  }

  /** `PUT /me/shows` (save-shows-user) */
  saveShowsUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/shows", params, body, options);
  }

  /** `GET /me/shows/contains` (check-users-saved-shows) */
  checkUsersSavedShows(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/shows/contains", params, undefined, options);
  }

  /** `GET /me/top/artists` (get-users-top-artists) */
  getUsersTopArtists(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/top/artists", params, undefined, options);
  }

  /** `GET /me/top/tracks` (get-users-top-tracks) */
  getUsersTopTracks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/top/tracks", params, undefined, options);
  }

  /** `DELETE /me/tracks` (remove-tracks-user) */
  removeTracksUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/me/tracks", params, body, options);
  }

  /** `GET /me/tracks` (get-users-saved-tracks) */
  getUsersSavedTracks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/tracks", params, undefined, options);
  }

  /** `PUT /me/tracks` (save-tracks-user) */
  saveTracksUser(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/me/tracks", params, body, options);
  }

  /** `GET /me/tracks/contains` (check-users-saved-tracks) */
  checkUsersSavedTracks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/me/tracks/contains", params, undefined, options);
  }

  /** `GET /playlists/{playlist_id}` (get-playlist) */
  getPlaylist(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/playlists/{playlist_id}", params, undefined, options);
  }

  /** `PUT /playlists/{playlist_id}` (change-playlist-details) */
  changePlaylistDetails(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/playlists/{playlist_id}", params, body, options);
  }

  /** `DELETE /playlists/{playlist_id}/followers` (unfollow-playlist) */
  unfollowPlaylist(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/playlists/{playlist_id}/followers", params, undefined, options);
  }

  /** `PUT /playlists/{playlist_id}/followers` (follow-playlist) */
  followPlaylist(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/playlists/{playlist_id}/followers", params, body, options);
  }

  /** `GET /playlists/{playlist_id}/followers/contains` (check-if-user-follows-playlist) */
  checkIfUserFollowsPlaylist(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/playlists/{playlist_id}/followers/contains", params, undefined, options);
  }

  /** `GET /playlists/{playlist_id}/images` (get-playlist-cover) */
  getPlaylistCover(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/playlists/{playlist_id}/images", params, undefined, options);
  }

  /** `PUT /playlists/{playlist_id}/images` (upload-custom-playlist-cover) */
  uploadCustomPlaylistCover(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.send({
      method: "PUT",
      path: "/playlists/{playlist_id}/images",
      params,
      body,
      contentType: "image/jpeg",
      options,
    });
  }

  /** `DELETE /playlists/{playlist_id}/tracks` (remove-tracks-playlist) */
  removeTracksPlaylist(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("DELETE", "/playlists/{playlist_id}/tracks", params, body, options);
  }

  /** `GET /playlists/{playlist_id}/tracks` (get-playlists-tracks) */
  getPlaylistsTracks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/playlists/{playlist_id}/tracks", params, undefined, options);
  }

  /** `POST /playlists/{playlist_id}/tracks` (add-tracks-to-playlist) */
  addTracksToPlaylist(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("POST", "/playlists/{playlist_id}/tracks", params, body, options);
  }

  /** `PUT /playlists/{playlist_id}/tracks` (reorder-or-replace-playlists-tracks) */
  reorderOrReplacePlaylistsTracks(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("PUT", "/playlists/{playlist_id}/tracks", params, body, options);
  }

  /** `GET /recommendations` (get-recommendations) */
  getRecommendations(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/recommendations", params, undefined, options);
  }

  /** `GET /recommendations/available-genre-seeds` (get-recommendation-genres) */
  getRecommendationGenres(options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/recommendations/available-genre-seeds", undefined, undefined, options);
  }

  /** `GET /search` (search) */
  searchItems(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/search", params, undefined, options);
  }

  /** `GET /shows` (get-multiple-shows) */
  getMultipleShows(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/shows", params, undefined, options);
  }

  /** `GET /shows/{id}` (get-a-show) */
  getAShow(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/shows/{id}", params, undefined, options);
  }

  /** `GET /shows/{id}/episodes` (get-a-shows-episodes) */
  getAShowsEpisodes(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/shows/{id}/episodes", params, undefined, options);
  }

  /** `GET /tracks` (get-several-tracks) */
  getSeveralTracks(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/tracks", params, undefined, options);
  }

  /** `GET /tracks/{id}` (get-track) */
  getTrack(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/tracks/{id}", params, undefined, options);
  }

  /** `GET /users/{user_id}` (get-users-profile) */
  getUsersProfile(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/users/{user_id}", params, undefined, options);
  }

  /** `GET /users/{user_id}/playlists` (get-list-users-playlists) */
  getListUsersPlaylists(params: Params = {}, options: RequestOptions = {}): Promise<Json> {
    return this.op("GET", "/users/{user_id}/playlists", params, undefined, options);
  }

  /** `POST /users/{user_id}/playlists` (create-playlist) */
  createPlaylist(params: Params = {}, body?: JsonValue, options: RequestOptions = {}): Promise<Json> {
    return this.op("POST", "/users/{user_id}/playlists", params, body, options);
  }
}

/** Every operation of the Spotify Web API, in OpenAPI document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/albums", operationId: "get-multiple-albums" },
  { method: "GET", path: "/albums/{id}", operationId: "get-an-album" },
  { method: "GET", path: "/albums/{id}/tracks", operationId: "get-an-albums-tracks" },
  { method: "GET", path: "/artists", operationId: "get-multiple-artists" },
  { method: "GET", path: "/artists/{id}", operationId: "get-an-artist" },
  { method: "GET", path: "/artists/{id}/albums", operationId: "get-an-artists-albums" },
  { method: "GET", path: "/artists/{id}/related-artists", operationId: "get-an-artists-related-artists" },
  { method: "GET", path: "/artists/{id}/top-tracks", operationId: "get-an-artists-top-tracks" },
  { method: "GET", path: "/audio-analysis/{id}", operationId: "get-audio-analysis" },
  { method: "GET", path: "/audio-features", operationId: "get-several-audio-features" },
  { method: "GET", path: "/audio-features/{id}", operationId: "get-audio-features" },
  { method: "GET", path: "/audiobooks", operationId: "get-multiple-audiobooks" },
  { method: "GET", path: "/audiobooks/{id}", operationId: "get-an-audiobook" },
  { method: "GET", path: "/audiobooks/{id}/chapters", operationId: "get-audiobook-chapters" },
  { method: "GET", path: "/browse/categories", operationId: "get-categories" },
  { method: "GET", path: "/browse/categories/{category_id}", operationId: "get-a-category" },
  { method: "GET", path: "/browse/categories/{category_id}/playlists", operationId: "get-a-categories-playlists" },
  { method: "GET", path: "/browse/featured-playlists", operationId: "get-featured-playlists" },
  { method: "GET", path: "/browse/new-releases", operationId: "get-new-releases" },
  { method: "GET", path: "/chapters", operationId: "get-several-chapters" },
  { method: "GET", path: "/chapters/{id}", operationId: "get-a-chapter" },
  { method: "GET", path: "/episodes", operationId: "get-multiple-episodes" },
  { method: "GET", path: "/episodes/{id}", operationId: "get-an-episode" },
  { method: "GET", path: "/markets", operationId: "get-available-markets" },
  { method: "GET", path: "/me", operationId: "get-current-users-profile" },
  { method: "DELETE", path: "/me/albums", operationId: "remove-albums-user" },
  { method: "GET", path: "/me/albums", operationId: "get-users-saved-albums" },
  { method: "PUT", path: "/me/albums", operationId: "save-albums-user" },
  { method: "GET", path: "/me/albums/contains", operationId: "check-users-saved-albums" },
  { method: "DELETE", path: "/me/audiobooks", operationId: "remove-audiobooks-user" },
  { method: "GET", path: "/me/audiobooks", operationId: "get-users-saved-audiobooks" },
  { method: "PUT", path: "/me/audiobooks", operationId: "save-audiobooks-user" },
  { method: "GET", path: "/me/audiobooks/contains", operationId: "check-users-saved-audiobooks" },
  { method: "DELETE", path: "/me/episodes", operationId: "remove-episodes-user" },
  { method: "GET", path: "/me/episodes", operationId: "get-users-saved-episodes" },
  { method: "PUT", path: "/me/episodes", operationId: "save-episodes-user" },
  { method: "GET", path: "/me/episodes/contains", operationId: "check-users-saved-episodes" },
  { method: "DELETE", path: "/me/following", operationId: "unfollow-artists-users" },
  { method: "GET", path: "/me/following", operationId: "get-followed" },
  { method: "PUT", path: "/me/following", operationId: "follow-artists-users" },
  { method: "GET", path: "/me/following/contains", operationId: "check-current-user-follows" },
  { method: "GET", path: "/me/player", operationId: "get-information-about-the-users-current-playback" },
  { method: "PUT", path: "/me/player", operationId: "transfer-a-users-playback" },
  { method: "GET", path: "/me/player/currently-playing", operationId: "get-the-users-currently-playing-track" },
  { method: "GET", path: "/me/player/devices", operationId: "get-a-users-available-devices" },
  { method: "POST", path: "/me/player/next", operationId: "skip-users-playback-to-next-track" },
  { method: "PUT", path: "/me/player/pause", operationId: "pause-a-users-playback" },
  { method: "PUT", path: "/me/player/play", operationId: "start-a-users-playback" },
  { method: "POST", path: "/me/player/previous", operationId: "skip-users-playback-to-previous-track" },
  { method: "GET", path: "/me/player/queue", operationId: "get-queue" },
  { method: "POST", path: "/me/player/queue", operationId: "add-to-queue" },
  { method: "GET", path: "/me/player/recently-played", operationId: "get-recently-played" },
  { method: "PUT", path: "/me/player/repeat", operationId: "set-repeat-mode-on-users-playback" },
  { method: "PUT", path: "/me/player/seek", operationId: "seek-to-position-in-currently-playing-track" },
  { method: "PUT", path: "/me/player/shuffle", operationId: "toggle-shuffle-for-users-playback" },
  { method: "PUT", path: "/me/player/volume", operationId: "set-volume-for-users-playback" },
  { method: "GET", path: "/me/playlists", operationId: "get-a-list-of-current-users-playlists" },
  { method: "DELETE", path: "/me/shows", operationId: "remove-shows-user" },
  { method: "GET", path: "/me/shows", operationId: "get-users-saved-shows" },
  { method: "PUT", path: "/me/shows", operationId: "save-shows-user" },
  { method: "GET", path: "/me/shows/contains", operationId: "check-users-saved-shows" },
  { method: "GET", path: "/me/top/artists", operationId: "get-users-top-artists" },
  { method: "GET", path: "/me/top/tracks", operationId: "get-users-top-tracks" },
  { method: "DELETE", path: "/me/tracks", operationId: "remove-tracks-user" },
  { method: "GET", path: "/me/tracks", operationId: "get-users-saved-tracks" },
  { method: "PUT", path: "/me/tracks", operationId: "save-tracks-user" },
  { method: "GET", path: "/me/tracks/contains", operationId: "check-users-saved-tracks" },
  { method: "GET", path: "/playlists/{playlist_id}", operationId: "get-playlist" },
  { method: "PUT", path: "/playlists/{playlist_id}", operationId: "change-playlist-details" },
  { method: "DELETE", path: "/playlists/{playlist_id}/followers", operationId: "unfollow-playlist" },
  { method: "PUT", path: "/playlists/{playlist_id}/followers", operationId: "follow-playlist" },
  { method: "GET", path: "/playlists/{playlist_id}/followers/contains", operationId: "check-if-user-follows-playlist" },
  { method: "GET", path: "/playlists/{playlist_id}/images", operationId: "get-playlist-cover" },
  { method: "PUT", path: "/playlists/{playlist_id}/images", operationId: "upload-custom-playlist-cover" },
  { method: "DELETE", path: "/playlists/{playlist_id}/tracks", operationId: "remove-tracks-playlist" },
  { method: "GET", path: "/playlists/{playlist_id}/tracks", operationId: "get-playlists-tracks" },
  { method: "POST", path: "/playlists/{playlist_id}/tracks", operationId: "add-tracks-to-playlist" },
  { method: "PUT", path: "/playlists/{playlist_id}/tracks", operationId: "reorder-or-replace-playlists-tracks" },
  { method: "GET", path: "/recommendations", operationId: "get-recommendations" },
  { method: "GET", path: "/recommendations/available-genre-seeds", operationId: "get-recommendation-genres" },
  { method: "GET", path: "/search", operationId: "search" },
  { method: "GET", path: "/shows", operationId: "get-multiple-shows" },
  { method: "GET", path: "/shows/{id}", operationId: "get-a-show" },
  { method: "GET", path: "/shows/{id}/episodes", operationId: "get-a-shows-episodes" },
  { method: "GET", path: "/tracks", operationId: "get-several-tracks" },
  { method: "GET", path: "/tracks/{id}", operationId: "get-track" },
  { method: "GET", path: "/users/{user_id}", operationId: "get-users-profile" },
  { method: "GET", path: "/users/{user_id}/playlists", operationId: "get-list-users-playlists" },
  { method: "POST", path: "/users/{user_id}/playlists", operationId: "create-playlist" },
];

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
