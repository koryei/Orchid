/**
 * Zero-dependency TypeScript SDK for the SoundCloud Public API
 * (`apisguru-apis-soundcloud.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `FormData`, `Blob` and `AbortController`.
 *
 * Every outbound request is hardened: path parameters cannot traverse, query
 * and header keys cannot pollute prototypes, header values cannot inject CRLF,
 * responses are bounded in size and nesting depth, and error messages are
 * redacted so credentials never leak into logs.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the SoundCloud OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/connect", operationId: "authorize" },
  { method: "DELETE", path: "/likes/playlists/{playlist_id}", operationId: "unlikePlaylist" },
  { method: "POST", path: "/likes/playlists/{playlist_id}", operationId: "likePlaylist" },
  { method: "DELETE", path: "/likes/tracks/{track_id}", operationId: "unlikeTrack" },
  { method: "POST", path: "/likes/tracks/{track_id}", operationId: "likeTrack" },
  { method: "GET", path: "/me", operationId: "getMe" },
  { method: "GET", path: "/me/activities", operationId: "getMyActivities" },
  { method: "GET", path: "/me/activities/all/own", operationId: "getMyOwnActivities" },
  { method: "GET", path: "/me/activities/tracks", operationId: "getMyTrackActivities" },
  { method: "GET", path: "/me/connections", operationId: "getMyConnections" },
  { method: "GET", path: "/me/connections/{connection_id}", operationId: "getMyConnection" },
  { method: "GET", path: "/me/favorites/ids", operationId: "getMyFavoriteIds" },
  { method: "GET", path: "/me/followers", operationId: "getMyFollowers" },
  { method: "GET", path: "/me/followers/{follower_id}", operationId: "getMyFollower" },
  { method: "GET", path: "/me/followings", operationId: "getMyFollowings" },
  { method: "GET", path: "/me/followings/tracks", operationId: "getMyFollowingTracks" },
  { method: "DELETE", path: "/me/followings/{user_id}", operationId: "unfollowUser" },
  { method: "GET", path: "/me/followings/{user_id}", operationId: "getMyFollowing" },
  { method: "PUT", path: "/me/followings/{user_id}", operationId: "followUser" },
  { method: "GET", path: "/me/likes/tracks", operationId: "getMyLikedTracks" },
  { method: "GET", path: "/me/playlists", operationId: "getMyPlaylists" },
  { method: "GET", path: "/me/playlists/{playlist_id}", operationId: "getMyPlaylist" },
  { method: "GET", path: "/me/tracks", operationId: "getMyTracks" },
  { method: "GET", path: "/me/tracks/{track_id}", operationId: "getMyTrack" },
  { method: "POST", path: "/oauth2/token", operationId: "exchangeToken" },
  { method: "GET", path: "/playlists", operationId: "searchPlaylists" },
  { method: "POST", path: "/playlists", operationId: "createPlaylist" },
  { method: "DELETE", path: "/playlists/{playlist_id}", operationId: "deletePlaylist" },
  { method: "GET", path: "/playlists/{playlist_id}", operationId: "getPlaylist" },
  { method: "PUT", path: "/playlists/{playlist_id}", operationId: "updatePlaylist" },
  { method: "GET", path: "/playlists/{playlist_id}/reposters", operationId: "getPlaylistReposters" },
  { method: "GET", path: "/playlists/{playlist_id}/tracks", operationId: "getPlaylistTracks" },
  { method: "DELETE", path: "/reposts/playlists/{playlist_id}", operationId: "unrepostPlaylist" },
  { method: "POST", path: "/reposts/playlists/{playlist_id}", operationId: "repostPlaylist" },
  { method: "DELETE", path: "/reposts/tracks/{track_id}", operationId: "unrepostTrack" },
  { method: "POST", path: "/reposts/tracks/{track_id}", operationId: "repostTrack" },
  { method: "GET", path: "/resolve", operationId: "resolveUrl" },
  { method: "GET", path: "/tracks", operationId: "searchTracks" },
  { method: "POST", path: "/tracks", operationId: "uploadTrack" },
  { method: "DELETE", path: "/tracks/{track_id}", operationId: "deleteTrack" },
  { method: "GET", path: "/tracks/{track_id}", operationId: "getTrack" },
  { method: "PUT", path: "/tracks/{track_id}", operationId: "updateTrack" },
  { method: "GET", path: "/tracks/{track_id}/comments", operationId: "getTrackComments" },
  { method: "POST", path: "/tracks/{track_id}/comments", operationId: "createTrackComment" },
  { method: "GET", path: "/tracks/{track_id}/favoriters", operationId: "getTrackFavoriters" },
  { method: "GET", path: "/tracks/{track_id}/related", operationId: "getRelatedTracks" },
  { method: "GET", path: "/tracks/{track_id}/reposters", operationId: "getTrackReposters" },
  { method: "GET", path: "/tracks/{track_id}/streams", operationId: "getTrackStreams" },
  { method: "GET", path: "/users", operationId: "searchUsers" },
  { method: "GET", path: "/users/{user_id}", operationId: "getUser" },
  { method: "GET", path: "/users/{user_id}/comments", operationId: "getUserComments" },
  { method: "GET", path: "/users/{user_id}/favorites", operationId: "getUserFavorites" },
  { method: "GET", path: "/users/{user_id}/followers", operationId: "getUserFollowers" },
  { method: "GET", path: "/users/{user_id}/followings", operationId: "getUserFollowings" },
  { method: "GET", path: "/users/{user_id}/followings/{following_id}", operationId: "getUserFollowing" },
  { method: "GET", path: "/users/{user_id}/likes/tracks", operationId: "getUserLikedTracks" },
  { method: "GET", path: "/users/{user_id}/playlists", operationId: "getUserPlaylists" },
  { method: "GET", path: "/users/{user_id}/tracks", operationId: "getUserTracks" },
  { method: "GET", path: "/users/{user_id}/web-profiles", operationId: "getUserWebProfiles" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Range filter serialised as a `deepObject` query parameter. */
export interface RangeFilter {
  from?: string | number;
  to?: string | number;
}

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[]
  | RangeFilter;

/** SoundCloud error envelope. */
export interface SoundCloudErrorBody {
  code?: number;
  message?: string;
  link?: string;
  status?: string;
  error?: string | null;
  errors?: unknown[];
  spam_warning_urn?: string;
}

/** Minimal SoundCloud user representation embedded in other resources. */
export interface MetaUser {
  id?: number;
  kind?: string;
  username?: string;
  permalink?: string;
  permalink_url?: string;
  avatar_url?: string;
  uri?: string;
  created_at?: string;
  last_modified?: string;
}

/** Subscription attached to a user account. */
export interface Subscription {
  product?: { id?: string; name?: string };
  recurring?: boolean;
}

/** SoundCloud user object. */
export interface User extends MetaUser {
  full_name?: string;
  first_name?: string;
  last_name?: string;
  city?: string;
  country?: string;
  description?: string;
  discogs_name?: string;
  myspace_name?: string;
  followers_count?: number;
  followings_count?: number;
  track_count?: number;
  playlist_count?: number;
  public_favorites_count?: number;
  reposts_count?: number;
  plan?: string;
  website?: string;
  website_title?: string;
  locale?: string;
  primary_email_confirmed?: boolean;
  private_playlists_count?: number;
  private_tracks_count?: number;
  upload_seconds_left?: number;
  quota?: { unlimited_upload_quota?: boolean; upload_seconds_left?: number; upload_seconds_used?: number };
  subscriptions?: Subscription[];
}

/** SoundCloud track object. */
export interface Track {
  id?: number;
  kind?: string;
  title?: string;
  uri?: string;
  permalink_url?: string;
  artwork_url?: string;
  waveform_url?: string;
  stream_url?: string;
  download_url?: string;
  secret_uri?: string;
  description?: string;
  genre?: string;
  tag_list?: string;
  license?: string;
  label_name?: string;
  isrc?: string;
  key_signature?: string;
  bpm?: number;
  duration?: number;
  comment_count?: number;
  commentable?: boolean;
  created_at?: string;
  download_count?: number;
  downloadable?: string;
  embeddable_by?: string;
  favoritings_count?: number;
  playback_count?: number;
  reposts_count?: number;
  sharing?: string;
  streamable?: boolean;
  user_favorite?: boolean;
  user_playback_count?: number;
  purchase_title?: string;
  purchase_url?: string;
  release?: string;
  release_day?: number;
  release_month?: number;
  release_year?: number;
  available_country_codes?: string;
  access?: "playable" | "preview" | "blocked" | null;
  user?: MetaUser;
}

/** SoundCloud playlist (set) object. */
export interface Playlist {
  id?: number;
  kind?: string;
  title?: string;
  uri?: string;
  permalink?: string;
  permalink_url?: string;
  tracks_uri?: string | null;
  artwork_url?: string;
  description?: string;
  genre?: string;
  tag_list?: string;
  tags?: string | null;
  license?: string;
  label?: MetaUser;
  label_id?: number;
  label_name?: string;
  created_at?: string;
  last_modified?: string;
  duration?: number;
  downloadable?: boolean;
  ean?: string;
  embeddable_by?: string;
  likes_count?: number;
  playlist_type?: string;
  purchase_title?: string;
  purchase_url?: string;
  release?: string;
  release_day?: number;
  release_month?: number;
  release_year?: number;
  sharing?: string;
  streamable?: boolean;
  track_count?: number;
  type?: string;
  user?: MetaUser;
  user_id?: number;
  tracks?: Track[];
}

/** SoundCloud comment object. */
export interface Comment {
  id?: number;
  kind?: string;
  body?: string;
  created_at?: string;
  timestamp?: string | number;
  track_id?: number;
  user_id?: number;
  uri?: string;
  user?: MetaUser & { followers_count?: number; followings_count?: number; reposts_count?: number };
}

/** SoundCloud connection object. */
export interface Connection {
  id?: number;
  kind?: string;
  created_at?: string;
  display_name?: string;
  service?: string;
  type?: string;
  uri?: string;
  post_favorite?: boolean;
  post_publish?: boolean;
}

/** Web profile link attached to a user. */
export interface WebProfile {
  id?: number;
  kind?: string;
  created_at?: string;
  service?: string;
  title?: string;
  url?: string;
  username?: string;
}

/** Streamable URLs of a track. */
export interface Streams {
  hls_mp3_128_url?: string;
  hls_opus_64_url?: string;
  http_mp3_128_url?: string;
  preview_mp3_128_url?: string;
}

/** User activity entry. */
export interface Activity {
  created_at?: string;
  origin?: Track | Playlist;
  type?: string;
}

/** Paginated SoundCloud collection envelope. */
export interface Collection<T> {
  collection?: T[];
  next_href?: string;
  future_href?: string;
}

/** OAuth2 access token response. */
export interface OAuthToken {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
}

/** Form payload accepted by `POST /oauth2/token`. */
export interface OAuthTokenRequest {
  grant_type: "authorization_code" | "refresh_token" | "client_credentials" | "password";
  client_id: string;
  client_secret: string;
  code?: string;
  redirect_uri?: string;
  refresh_token?: string;
  username?: string;
  password?: string;
}

/** Playlist body accepted by create/update playlist operations. */
export interface PlaylistPayload {
  playlist?: {
    title?: string;
    description?: string;
    sharing?: "public" | "private";
    tracks?: { id: string | number }[];
  };
}

/** Track metadata body accepted by `PUT /tracks/{track_id}`. */
export interface TrackMetadataPayload {
  track?: {
    title?: string;
    description?: string;
    genre?: string;
    tag_list?: string;
    license?: string;
    permalink?: string;
    purchase_url?: string;
    release?: string;
    release_date?: string;
    sharing?: "public" | "private";
    streamable?: boolean;
    downloadable?: boolean;
    commentable?: boolean;
    embeddable_by?: "all" | "me" | "none";
    isrc?: string;
    label_name?: string;
  };
}

/** Track upload body accepted by `POST /tracks` (multipart form fields). */
export type TrackUploadPayload = Record<string, string | number | boolean | Blob | null | undefined>;

/** Comment body accepted by `POST /tracks/{track_id}/comments`. */
export interface CommentPayload {
  comment: { body: string; timestamp?: string | number };
}

/** Common pagination / access query parameters. */
export interface QueryParams {
  access?: string | readonly string[];
  limit?: number;
  offset?: number;
  linked_partitioning?: boolean;
  secret_token?: string;
  q?: string;
  ids?: string;
  genres?: string;
  tags?: string;
  bpm?: RangeFilter;
  duration?: RangeFilter;
  created_at?: RangeFilter;
  url?: string;
  client_id?: string;
  redirect_uri?: string;
  response_type?: "code" | "token" | "code_and_token";
  scope?: string;
  state?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.soundcloud.com`. */
  baseUrl?: string;
  /** OAuth client id sent as `client_id` when an operation needs it. */
  clientId?: string;
  /** OAuth access token sent as `Authorization: OAuth <token>`. */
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

const DEFAULT_BASE_URL = "https://api.soundcloud.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Largest response body the SDK will read before refusing it. */
export const MAX_RESPONSE_BYTES = 2_000_000;
/** Deepest JSON nesting the SDK will decode (denial-of-service guard). */
export const MAX_JSON_DEPTH = 32;
/** Object keys that would poison a prototype if merged anywhere. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Replace every credential-like fragment of `value` with `[redacted]`.
 *
 * Used for all error text so tokens, secrets and passwords can never reach a
 * log sink, an MCP tool result or an exception message.
 */
export function redact(value: string): string {
  return value
    .replace(/\bBearer\s+[^\s,;"']+/gi, "Bearer [redacted]")
    .replace(/\bOAuth\s+[^\s,;"']+/gi, "OAuth [redacted]")
    .replace(/((?:access|refresh|secret|id)_token=)[^&\s]+/gi, "$1[redacted]")
    .replace(/((?:client_secret|password)=)[^&\s]+/gi, "$1[redacted]");
}

/** True when `key` is a prototype-pollution vector. */
export function isDangerousKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject header values that could smuggle a second header or response. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate a path template substitution.
 *
 * Rejects traversal segments (raw or percent-encoded, including double
 * encoding and encoded slashes), NUL bytes, absolute URLs and scheme-relative
 * hosts so a hostile path parameter can never escape its segment.
 */
export function assertSafePathValue(name: string, value: string): string {
  const decoded = (() => {
    let current = value;
    for (let round = 0; round < 3; round += 1) {
      let next: string;
      try {
        next = decodeURIComponent(current);
      } catch {
        throw new Error(`Malformed encoding in path parameter: ${name}`);
      }
      if (next === current) return current;
      current = next;
    }
    return current;
  })();
  const hostile =
    /[\\/]/.test(decoded) ||
    decoded.includes("..") ||
    /[\0\r\n]/.test(decoded) ||
    /^[a-z][a-z0-9+.-]*:/i.test(decoded) ||
    decoded.startsWith("//");
  if (hostile) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Reject deeply nested JSON before it can blow the stack. */
function assertDepth(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new ApiError("Response JSON nested too deeply", 200, undefined);
  }
  if (Array.isArray(value)) {
    for (const entry of value) assertDepth(entry, depth + 1);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const entry of Object.values(value)) assertDepth(entry, depth + 1);
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new ApiError("Response body too large", ok ? 200 : 0, undefined);
  }
  try {
    const parsed: unknown = JSON.parse(text);
    assertDepth(parsed);
    return parsed;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (isDangerousKey(key)) {
      throw new Error(`Unsafe query parameter: ${key}`);
    }
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length > 0) url.searchParams.set(key, value.map(String).join(","));
      continue;
    }
    if (typeof value === "object") {
      for (const [sub, subValue] of Object.entries(value)) {
        if (isDangerousKey(sub)) {
          throw new Error(`Unsafe query parameter: ${key}[${sub}]`);
        }
        if (subValue !== undefined && subValue !== null) {
          url.searchParams.set(`${key}[${sub}]`, String(subValue));
        }
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function formDataOf(payload: TrackUploadPayload): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (isDangerousKey(key)) {
      throw new Error(`Unsafe form field: ${key}`);
    }
    if (value === undefined || value === null) continue;
    if (value instanceof Blob) {
      form.append(key, value, key);
      continue;
    }
    form.append(key, String(value));
  }
  return form;
}

/**
 * Typed client for the SoundCloud Public API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.SOUNDCLOUD_TOKEN });
 * const me = await client.getMe();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly clientId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.clientId = options.clientId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Embedded credentials are not allowed in URLs");
    }
    let root = "/";
    for (const segment of new URL(base).pathname.split("/")) {
      if (segment === "") continue;
      root = `${root}${segment}/`;
    }
    if (!url.pathname.startsWith(root)) {
      throw new Error("URL path escaped the API root (path traversal blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** Interpolate `{name}` path template parameters with validated URL encoding. */
  static fill(template: string, params: Record<string, string | number>): string {
    return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return assertSafePathValue(name, String(value));
    });
  }

  /** `GET /connect` — OAuth2 authorization endpoint. */
  async authorize(params: Pick<QueryParams, "client_id" | "redirect_uri" | "response_type" | "scope" | "state">, options: RequestOptions = {}): Promise<string> {
    return this.send<string>("GET", "/connect", params, options);
  }

  /** `DELETE /likes/playlists/{playlist_id}` — unlikes a playlist. */
  async unlikePlaylist(playlistId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", OrchidClient.fill("/likes/playlists/{playlist_id}", { playlist_id: playlistId }), {}, options);
  }

  /** `POST /likes/playlists/{playlist_id}` — likes a playlist. */
  async likePlaylist(playlistId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", OrchidClient.fill("/likes/playlists/{playlist_id}", { playlist_id: playlistId }), {}, options);
  }

  /** `DELETE /likes/tracks/{track_id}` — unlikes a track. */
  async unlikeTrack(trackId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", OrchidClient.fill("/likes/tracks/{track_id}", { track_id: trackId }), {}, options);
  }

  /** `POST /likes/tracks/{track_id}` — likes a track. */
  async likeTrack(trackId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", OrchidClient.fill("/likes/tracks/{track_id}", { track_id: trackId }), {}, options);
  }

  /** `GET /me` — authenticated user's information. */
  async getMe(options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", "/me", {}, options);
  }

  /** `GET /me/activities` — authenticated user's activities. */
  async getMyActivities(params: Pick<QueryParams, "access" | "limit"> = {}, options: RequestOptions = {}): Promise<Collection<Activity>> {
    return this.send<Collection<Activity>>("GET", "/me/activities", params, options);
  }

  /** `GET /me/activities/all/own` — recent own activities. */
  async getMyOwnActivities(params: Pick<QueryParams, "access" | "limit"> = {}, options: RequestOptions = {}): Promise<Collection<Activity>> {
    return this.send<Collection<Activity>>("GET", "/me/activities/all/own", params, options);
  }

  /** `GET /me/activities/tracks` — recent track related activities. */
  async getMyTrackActivities(params: Pick<QueryParams, "access" | "limit"> = {}, options: RequestOptions = {}): Promise<Collection<Activity>> {
    return this.send<Collection<Activity>>("GET", "/me/activities/tracks", params, options);
  }

  /** `GET /me/connections` — connected social accounts. */
  async getMyConnections(params: Pick<QueryParams, "limit" | "offset"> = {}, options: RequestOptions = {}): Promise<Connection[]> {
    return this.send<Connection[]>("GET", "/me/connections", params, options);
  }

  /** `GET /me/connections/{connection_id}` — one connected social account. */
  async getMyConnection(connectionId: number, options: RequestOptions = {}): Promise<Connection> {
    return this.send<Connection>("GET", OrchidClient.fill("/me/connections/{connection_id}", { connection_id: connectionId }), {}, options);
  }

  /** `GET /me/favorites/ids` — deprecated favourites ids. */
  async getMyFavoriteIds(params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/me/favorites/ids", params, options);
  }

  /** `GET /me/followers` — users following the authenticated user. */
  async getMyFollowers(params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<Collection<User>> {
    return this.send<Collection<User>>("GET", "/me/followers", params, options);
  }

  /** `GET /me/followers/{follower_id}` — deprecated single follower lookup. */
  async getMyFollower(followerId: number, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", OrchidClient.fill("/me/followers/{follower_id}", { follower_id: followerId }), {}, options);
  }

  /** `GET /me/followings` — users followed by the authenticated user. */
  async getMyFollowings(params: Pick<QueryParams, "limit" | "offset"> = {}, options: RequestOptions = {}): Promise<Collection<User>> {
    return this.send<Collection<User>>("GET", "/me/followings", params, options);
  }

  /** `GET /me/followings/tracks` — recent tracks of followed users. */
  async getMyFollowingTracks(params: Pick<QueryParams, "access" | "limit" | "offset"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", "/me/followings/tracks", params, options);
  }

  /** `DELETE /me/followings/{user_id}` — unfollows a user. */
  async unfollowUser(userId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", OrchidClient.fill("/me/followings/{user_id}", { user_id: userId }), {}, options);
  }

  /** `GET /me/followings/{user_id}` — deprecated followed user lookup. */
  async getMyFollowing(userId: number, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", OrchidClient.fill("/me/followings/{user_id}", { user_id: userId }), {}, options);
  }

  /** `PUT /me/followings/{user_id}` — follows a user. */
  async followUser(userId: number, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("PUT", OrchidClient.fill("/me/followings/{user_id}", { user_id: userId }), {}, options);
  }

  /** `GET /me/likes/tracks` — favourite/liked tracks. */
  async getMyLikedTracks(params: Pick<QueryParams, "limit" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", "/me/likes/tracks", params, options);
  }

  /** `GET /me/playlists` — own playlists. */
  async getMyPlaylists(params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<Collection<Playlist>> {
    return this.send<Collection<Playlist>>("GET", "/me/playlists", params, options);
  }

  /** `GET /me/playlists/{playlist_id}` — deprecated own playlist lookup. */
  async getMyPlaylist(playlistId: number, options: RequestOptions = {}): Promise<Playlist> {
    return this.send<Playlist>("GET", OrchidClient.fill("/me/playlists/{playlist_id}", { playlist_id: playlistId }), {}, options);
  }

  /** `GET /me/tracks` — own tracks. */
  async getMyTracks(params: Pick<QueryParams, "limit" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", "/me/tracks", params, options);
  }

  /** `GET /me/tracks/{track_id}` — deprecated own track lookup. */
  async getMyTrack(trackId: number, options: RequestOptions = {}): Promise<Track> {
    return this.send<Track>("GET", OrchidClient.fill("/me/tracks/{track_id}", { track_id: trackId }), {}, options);
  }

  /** `POST /oauth2/token` — provision OAuth2 access tokens. */
  async exchangeToken(payload: OAuthTokenRequest, options: RequestOptions = {}): Promise<OAuthToken> {
    const body = new URLSearchParams();
    for (const [key, value] of Object.entries(payload)) {
      if (isDangerousKey(key)) {
        throw new Error(`Unsafe form field: ${key}`);
      }
      if (value !== undefined) body.set(key, String(value));
    }
    return this.send<OAuthToken>("POST", "/oauth2/token", {}, options, body, "application/x-www-form-urlencoded");
  }

  /** `GET /playlists` — playlist search. */
  async searchPlaylists(params: Pick<QueryParams, "q" | "access" | "limit" | "offset" | "linked_partitioning">, options: RequestOptions = {}): Promise<Collection<Playlist>> {
    return this.send<Collection<Playlist>>("GET", "/playlists", params, options);
  }

  /** `POST /playlists` — creates a playlist. */
  async createPlaylist(payload: PlaylistPayload, options: RequestOptions = {}): Promise<Playlist> {
    return this.send<Playlist>("POST", "/playlists", {}, options, JSON.stringify(payload), "application/json");
  }

  /** `DELETE /playlists/{playlist_id}` — deletes a playlist. */
  async deletePlaylist(playlistId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", OrchidClient.fill("/playlists/{playlist_id}", { playlist_id: playlistId }), {}, options);
  }

  /** `GET /playlists/{playlist_id}` — returns a playlist. */
  async getPlaylist(playlistId: number, params: Pick<QueryParams, "secret_token" | "access"> = {}, options: RequestOptions = {}): Promise<Playlist> {
    return this.send<Playlist>("GET", OrchidClient.fill("/playlists/{playlist_id}", { playlist_id: playlistId }), params, options);
  }

  /** `PUT /playlists/{playlist_id}` — updates a playlist. */
  async updatePlaylist(playlistId: number, payload: PlaylistPayload, options: RequestOptions = {}): Promise<Playlist> {
    return this.send<Playlist>("PUT", OrchidClient.fill("/playlists/{playlist_id}", { playlist_id: playlistId }), {}, options, JSON.stringify(payload), "application/json");
  }

  /** `GET /playlists/{playlist_id}/reposters` — playlist reposters. */
  async getPlaylistReposters(playlistId: number, params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<Collection<MetaUser>> {
    return this.send<Collection<MetaUser>>("GET", OrchidClient.fill("/playlists/{playlist_id}/reposters", { playlist_id: playlistId }), params, options);
  }

  /** `GET /playlists/{playlist_id}/tracks` — tracks under a playlist. */
  async getPlaylistTracks(playlistId: number, params: Pick<QueryParams, "secret_token" | "access" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", OrchidClient.fill("/playlists/{playlist_id}/tracks", { playlist_id: playlistId }), params, options);
  }

  /** `DELETE /reposts/playlists/{playlist_id}` — removes a playlist repost. */
  async unrepostPlaylist(playlistId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", OrchidClient.fill("/reposts/playlists/{playlist_id}", { playlist_id: playlistId }), {}, options);
  }

  /** `POST /reposts/playlists/{playlist_id}` — reposts a playlist. */
  async repostPlaylist(playlistId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", OrchidClient.fill("/reposts/playlists/{playlist_id}", { playlist_id: playlistId }), {}, options);
  }

  /** `DELETE /reposts/tracks/{track_id}` — removes a track repost. */
  async unrepostTrack(trackId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", OrchidClient.fill("/reposts/tracks/{track_id}", { track_id: trackId }), {}, options);
  }

  /** `POST /reposts/tracks/{track_id}` — reposts a track. */
  async repostTrack(trackId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", OrchidClient.fill("/reposts/tracks/{track_id}", { track_id: trackId }), {}, options);
  }

  /** `GET /resolve` — resolves soundcloud.com URLs to API resource URLs. */
  async resolveUrl(url: string, options: RequestOptions = {}): Promise<{ location?: string; status?: string }> {
    return this.send<{ location?: string; status?: string }>("GET", "/resolve", { url }, options);
  }

  /** `GET /tracks` — track search. */
  async searchTracks(params: Pick<QueryParams, "q" | "ids" | "genres" | "tags" | "bpm" | "duration" | "created_at" | "access" | "limit" | "offset" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", "/tracks", params, options);
  }

  /** `POST /tracks` — uploads a new track (multipart form). */
  async uploadTrack(payload: TrackUploadPayload, options: RequestOptions = {}): Promise<Track> {
    return this.send<Track>("POST", "/tracks", {}, options, formDataOf(payload));
  }

  /** `DELETE /tracks/{track_id}` — deletes a track. */
  async deleteTrack(trackId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", OrchidClient.fill("/tracks/{track_id}", { track_id: trackId }), {}, options);
  }

  /** `GET /tracks/{track_id}` — returns a track. */
  async getTrack(trackId: number, params: Pick<QueryParams, "secret_token"> = {}, options: RequestOptions = {}): Promise<Track> {
    return this.send<Track>("GET", OrchidClient.fill("/tracks/{track_id}", { track_id: trackId }), params, options);
  }

  /** `PUT /tracks/{track_id}` — updates track metadata (JSON body). */
  async updateTrack(trackId: number, payload: TrackMetadataPayload, options: RequestOptions = {}): Promise<Track> {
    return this.send<Track>("PUT", OrchidClient.fill("/tracks/{track_id}", { track_id: trackId }), {}, options, JSON.stringify(payload), "application/json");
  }

  /** `PUT /tracks/{track_id}` with a multipart/x-www-form-urlencoded payload. */
  async updateTrackData(trackId: number, payload: TrackUploadPayload, options: RequestOptions = {}): Promise<Track> {
    return this.send<Track>("PUT", OrchidClient.fill("/tracks/{track_id}", { track_id: trackId }), {}, options, formDataOf(payload));
  }

  /** `GET /tracks/{track_id}/comments` — comments posted on a track. */
  async getTrackComments(trackId: number, params: Pick<QueryParams, "limit" | "offset" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Comment>> {
    return this.send<Collection<Comment>>("GET", OrchidClient.fill("/tracks/{track_id}/comments", { track_id: trackId }), params, options);
  }

  /** `POST /tracks/{track_id}/comments` — creates a comment on a track. */
  async createTrackComment(trackId: number, payload: CommentPayload, options: RequestOptions = {}): Promise<Comment> {
    return this.send<Comment>("POST", OrchidClient.fill("/tracks/{track_id}/comments", { track_id: trackId }), {}, options, JSON.stringify(payload), "application/json");
  }

  /** `GET /tracks/{track_id}/favoriters` — users who liked a track. */
  async getTrackFavoriters(trackId: number, params: Pick<QueryParams, "limit" | "offset"> = {}, options: RequestOptions = {}): Promise<Collection<User>> {
    return this.send<Collection<User>>("GET", OrchidClient.fill("/tracks/{track_id}/favoriters", { track_id: trackId }), params, options);
  }

  /** `GET /tracks/{track_id}/related` — related tracks. */
  async getRelatedTracks(trackId: number, params: Pick<QueryParams, "access" | "limit" | "offset" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", OrchidClient.fill("/tracks/{track_id}/related", { track_id: trackId }), params, options);
  }

  /** `GET /tracks/{track_id}/reposters` — track reposters. */
  async getTrackReposters(trackId: number, params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<Collection<MetaUser>> {
    return this.send<Collection<MetaUser>>("GET", OrchidClient.fill("/tracks/{track_id}/reposters", { track_id: trackId }), params, options);
  }

  /** `GET /tracks/{track_id}/streams` — streamable URLs of a track. */
  async getTrackStreams(trackId: number, params: Pick<QueryParams, "secret_token"> = {}, options: RequestOptions = {}): Promise<Streams> {
    return this.send<Streams>("GET", OrchidClient.fill("/tracks/{track_id}/streams", { track_id: trackId }), params, options);
  }

  /** `GET /users` — user search. */
  async searchUsers(params: Pick<QueryParams, "q" | "ids" | "limit" | "offset" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<User>> {
    return this.send<Collection<User>>("GET", "/users", params, options);
  }

  /** `GET /users/{user_id}` — returns a user. */
  async getUser(userId: number, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", OrchidClient.fill("/users/{user_id}", { user_id: userId }), {}, options);
  }

  /** `GET /users/{user_id}/comments` — a user's comments. */
  async getUserComments(userId: number, params: Pick<QueryParams, "limit" | "offset"> = {}, options: RequestOptions = {}): Promise<Collection<Comment>> {
    return this.send<Collection<Comment>>("GET", OrchidClient.fill("/users/{user_id}/comments", { user_id: userId }), params, options);
  }

  /** `GET /users/{user_id}/favorites` — deprecated favourite tracks. */
  async getUserFavorites(userId: number, params: Pick<QueryParams, "limit" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", OrchidClient.fill("/users/{user_id}/favorites", { user_id: userId }), params, options);
  }

  /** `GET /users/{user_id}/followers` — a user's followers. */
  async getUserFollowers(userId: number, params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<Collection<User>> {
    return this.send<Collection<User>>("GET", OrchidClient.fill("/users/{user_id}/followers", { user_id: userId }), params, options);
  }

  /** `GET /users/{user_id}/followings` — users a user follows. */
  async getUserFollowings(userId: number, params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<Collection<User>> {
    return this.send<Collection<User>>("GET", OrchidClient.fill("/users/{user_id}/followings", { user_id: userId }), params, options);
  }

  /** `GET /users/{user_id}/followings/{following_id}` — deprecated following lookup. */
  async getUserFollowing(userId: number, followingId: number, options: RequestOptions = {}): Promise<User> {
    return this.send<User>("GET", OrchidClient.fill("/users/{user_id}/followings/{following_id}", { user_id: userId, following_id: followingId }), {}, options);
  }

  /** `GET /users/{user_id}/likes/tracks` — a user's liked tracks. */
  async getUserLikedTracks(userId: number, params: Pick<QueryParams, "access" | "limit" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", OrchidClient.fill("/users/{user_id}/likes/tracks", { user_id: userId }), params, options);
  }

  /** `GET /users/{user_id}/playlists` — a user's playlists. */
  async getUserPlaylists(userId: number, params: Pick<QueryParams, "access" | "limit" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Playlist>> {
    return this.send<Collection<Playlist>>("GET", OrchidClient.fill("/users/{user_id}/playlists", { user_id: userId }), params, options);
  }

  /** `GET /users/{user_id}/tracks` — a user's tracks. */
  async getUserTracks(userId: number, params: Pick<QueryParams, "access" | "limit" | "linked_partitioning"> = {}, options: RequestOptions = {}): Promise<Collection<Track>> {
    return this.send<Collection<Track>>("GET", OrchidClient.fill("/users/{user_id}/tracks", { user_id: userId }), params, options);
  }

  /** `GET /users/{user_id}/web-profiles` — links a user added to their profile. */
  async getUserWebProfiles(userId: number, params: Pick<QueryParams, "limit"> = {}, options: RequestOptions = {}): Promise<WebProfile[]> {
    return this.send<WebProfile[]>("GET", OrchidClient.fill("/users/{user_id}/web-profiles", { user_id: userId }), params, options);
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: BodyInit,
    contentType?: string
  ): Promise<T> {
    const finalQuery: Record<string, QueryValue> = { ...query };
    if (this.clientId !== undefined && finalQuery.client_id === undefined && path !== "/oauth2/token") {
      finalQuery.client_id = this.clientId;
    }
    const url = this.buildUrl(path, finalQuery);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (isDangerousKey(key)) {
            throw new Error(`Unsafe header name: ${key}`);
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`OAuth ${this.token}`));
        }
        if (contentType !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redact(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message));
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

/** Options for {@link TokenRefresher}. */
export interface TokenRefresherOptions {
  /** Treat a cached token as fresh this many milliseconds before it expires (default 0). */
  skewMs?: number;
}

/**
 * Single-flight OAuth2 token refresh coordinator.
 *
 * Concurrent callers that need a token for the same grant share exactly one
 * network round trip, which removes the refresh stampede (and the token leak
 * that follows it) when several in-flight requests observe a 401 at once.
 */
export class TokenRefresher {
  private readonly client: OrchidClient;
  private readonly skewMs: number;
  private readonly inflight = new Map<string, Promise<OAuthToken>>();
  private current: OAuthToken | undefined;
  private expiresAt = 0;

  constructor(client: OrchidClient, options: TokenRefresherOptions = {}) {
    this.client = client;
    this.skewMs = options.skewMs ?? 0;
  }

  /** The most recently obtained token, if any. */
  get token(): OAuthToken | undefined {
    return this.current;
  }

  /** Number of refreshes currently in flight (observability). */
  get pending(): number {
    return this.inflight.size;
  }

  /** Grant identity used to de-duplicate concurrent refreshes (secrets excluded). */
  static keyOf(payload: OAuthTokenRequest): string {
    const identity = payload.refresh_token ?? payload.code ?? payload.username ?? payload.client_id;
    return `${payload.grant_type}:${identity}`;
  }

  /** True when a cached token exists and has not expired yet. */
  isFresh(now: number = Date.now()): boolean {
    return this.current !== undefined && now + this.skewMs < this.expiresAt;
  }

  /** Refresh the token, sharing one in-flight request between concurrent callers. */
  refresh(payload: OAuthTokenRequest): Promise<OAuthToken> {
    if (this.isFresh()) {
      const cached = this.current;
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
    }
    const key = TokenRefresher.keyOf(payload);
    const existing = this.inflight.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const pending = this.client.exchangeToken(payload).then(
      (token) => {
        this.current = token;
        this.expiresAt = Date.now() + (token.expires_in ?? 0) * 1000;
        this.inflight.delete(key);
        return token;
      },
      (error: unknown) => {
        this.inflight.delete(key);
        if (error instanceof ApiError) {
          throw error;
        }
        throw error instanceof Error ? new Error(redact(error.message)) : new Error("Token refresh failed");
      }
    );
    this.inflight.set(key, pending);
    return pending;
  }
}
