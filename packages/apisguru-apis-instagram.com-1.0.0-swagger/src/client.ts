/**
 * Zero-dependency TypeScript SDK for the Instagram REST API
 * (`apisguru-apis-instagram.com-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (27 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/geographies/{geo-id}/media/recent", operationId: "getGeographyMediaRecent" },
  { method: "GET", path: "/locations/search", operationId: "searchLocations" },
  { method: "GET", path: "/locations/{location-id}", operationId: "getLocation" },
  { method: "GET", path: "/locations/{location-id}/media/recent", operationId: "getLocationMediaRecent" },
  { method: "GET", path: "/media/popular", operationId: "getPopularMedia" },
  { method: "GET", path: "/media/search", operationId: "searchMedia" },
  { method: "GET", path: "/media/shortcode/{shortcode}", operationId: "getMediaByShortcode" },
  { method: "GET", path: "/media/{media-id}", operationId: "getMedia" },
  { method: "GET", path: "/media/{media-id}/comments", operationId: "getMediaComments" },
  { method: "POST", path: "/media/{media-id}/comments", operationId: "createMediaComment" },
  { method: "DELETE", path: "/media/{media-id}/comments/{comment-id}", operationId: "deleteMediaComment" },
  { method: "DELETE", path: "/media/{media-id}/likes", operationId: "deleteMediaLike" },
  { method: "GET", path: "/media/{media-id}/likes", operationId: "getMediaLikes" },
  { method: "POST", path: "/media/{media-id}/likes", operationId: "createMediaLike" },
  { method: "GET", path: "/tags/search", operationId: "searchTags" },
  { method: "GET", path: "/tags/{tag-name}", operationId: "getTag" },
  { method: "GET", path: "/tags/{tag-name}/media/recent", operationId: "getTagMediaRecent" },
  { method: "GET", path: "/users/search", operationId: "searchUsers" },
  { method: "GET", path: "/users/self/feed", operationId: "getSelfFeed" },
  { method: "GET", path: "/users/self/media/liked", operationId: "getSelfMediaLiked" },
  { method: "GET", path: "/users/self/requested-by", operationId: "getSelfRequestedBy" },
  { method: "GET", path: "/users/{user-id}", operationId: "getUser" },
  { method: "GET", path: "/users/{user-id}/followed-by", operationId: "getUserFollowedBy" },
  { method: "GET", path: "/users/{user-id}/follows", operationId: "getUserFollows" },
  { method: "GET", path: "/users/{user-id}/media/recent", operationId: "getUserMediaRecent" },
  { method: "GET", path: "/users/{user-id}/relationship", operationId: "getUserRelationship" },
  { method: "POST", path: "/users/{user-id}/relationship", operationId: "setUserRelationship" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload decoded from a response body. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Envelope metadata returned by every Instagram endpoint. */
export interface MetaData {
  readonly code?: number;
}

/** Generic Instagram response envelope. */
export interface ApiResponse<T = Json> {
  readonly data?: T;
  readonly meta?: MetaData;
  readonly pagination?: { [key: string]: Json };
}

/** Short user representation embedded in media and relationship payloads. */
export interface UserShortInfo {
  readonly id?: string;
  readonly username?: string;
  readonly full_name?: string;
  readonly profile_picture?: string;
}

/** Full user representation returned by `GET /users/{user-id}`. */
export interface UserInfo extends UserShortInfo {
  readonly bio?: string;
  readonly website?: string;
  readonly counts?: { readonly media?: number; readonly follows?: number; readonly followed_by?: number };
}

/** Image or video rendition descriptor. */
export interface ImageInfo {
  readonly url?: string;
  readonly width?: number;
  readonly height?: number;
}

/** A media entry as returned by media, tag, location and user endpoints. */
export interface MediaEntry {
  readonly id?: string;
  readonly type?: string;
  readonly filter?: string;
  readonly link?: string;
  readonly created_time?: string;
  readonly user?: UserShortInfo;
  readonly images?: {
    readonly thumbnail?: ImageInfo;
    readonly low_resolution?: ImageInfo;
    readonly standard_resolution?: ImageInfo;
  };
  readonly videos?: { readonly low_resolution?: ImageInfo; readonly standard_resolution?: ImageInfo };
  readonly tags?: readonly string[];
  readonly caption?: { readonly id?: string; readonly text?: string; readonly created_time?: string };
  readonly likes?: { readonly count?: number; readonly data?: readonly UserShortInfo[] };
  readonly comments?: { readonly count?: number; readonly data?: readonly CommentEntry[] };
  readonly location?: LocationInfo;
  readonly user_has_liked?: boolean;
}

/** Single comment entry. */
export interface CommentEntry {
  readonly id?: string;
  readonly text?: string;
  readonly created_time?: string;
  readonly from?: UserShortInfo;
}

/** Location descriptor. */
export interface LocationInfo {
  readonly id?: string;
  readonly name?: string;
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Tag descriptor with media statistics. */
export interface TagInfo {
  readonly name?: string;
  readonly media_count?: number;
}

/** Relationship status between the authenticated user and a target user. */
export interface RelationshipInfo {
  readonly outgoing_status?: string;
  readonly incoming_status?: string;
  readonly target_user_is_private?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.instagram.com/v1`. */
  baseUrl?: string;
  /** OAuth access token sent as the `access_token` query parameter. */
  accessToken?: string;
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

/** Parameters shared by every call that accepts paging. */
export interface PagingParams {
  readonly count?: number;
  readonly min_id?: string;
  readonly max_id?: string;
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

const DEFAULT_BASE_URL = "https://api.instagram.com/v1";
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

function segment(value: string): string {
  return encodeURIComponent(value);
}

/** Join path segments, dropping empty ones and normalising slashes. */
function joinPath(...parts: readonly string[]): string {
  const joined = parts.filter((part) => part.length > 0).join("/");
  return joined.startsWith("/") ? joined : `/${joined}`;
}

/**
 * Reject relative paths that could escape the API root or smuggle a host:
 * protocol-relative (`//host`), traversal (`..`), backslashes and control
 * characters are all refused before any URL is constructed.
 */
function sanitizePath(path: string): string {
  if (/[\u0000-\u001f\u007f\\]/.test(path)) {
    throw new Error("Invalid character in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative path rejected (SSRF blocked)");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.split("/").some((part) => part === ".." || part === ".")) {
    throw new Error("Path traversal rejected");
  }
  return relative;
}

/**
 * Typed client for the Instagram REST API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const media = await client.getPopularMedia();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${sanitizePath(path)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /geographies/{geo-id}/media/recent` (deprecated upstream). */
  getGeographyMediaRecent(
    geoId: string,
    params: { readonly count?: number; readonly min_id?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>(
      "GET",
      joinPath("geographies", segment(geoId), "media", "recent"),
      { count: params.count, min_id: params.min_id },
      options
    );
  }

  /** `GET /locations/search` */
  searchLocations(
    params: {
      readonly distance?: number;
      readonly facebook_places_id?: string;
      readonly foursquare_id?: string;
      readonly foursquare_v2_id?: string;
      readonly lat?: number;
      readonly lng?: number;
    } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly LocationInfo[]>> {
    return this.response<readonly LocationInfo[]>("GET", "/locations/search", { ...params }, options);
  }

  /** `GET /locations/{location-id}` */
  getLocation(locationId: string, options: RequestOptions = {}): Promise<ApiResponse<LocationInfo>> {
    return this.response<LocationInfo>("GET", joinPath("locations", segment(locationId)), {}, options);
  }

  /** `GET /locations/{location-id}/media/recent` */
  getLocationMediaRecent(
    locationId: string,
    params: {
      readonly min_timestamp?: number;
      readonly max_timestamp?: number;
      readonly min_id?: string;
      readonly max_id?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>(
      "GET",
      joinPath("locations", segment(locationId), "media", "recent"),
      { ...params },
      options
    );
  }

  /** `GET /media/popular` (deprecated upstream). */
  getPopularMedia(options: RequestOptions = {}): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>("GET", "/media/popular", {}, options);
  }

  /** `GET /media/search` */
  searchMedia(
    params: {
      readonly lat: number;
      readonly lng: number;
      readonly min_timestamp?: number;
      readonly max_timestamp?: number;
      readonly distance?: number;
    },
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>("GET", "/media/search", { ...params }, options);
  }

  /** `GET /media/shortcode/{shortcode}` */
  getMediaByShortcode(shortcode: string, options: RequestOptions = {}): Promise<ApiResponse<MediaEntry>> {
    return this.response<MediaEntry>("GET", joinPath("media", "shortcode", segment(shortcode)), {}, options);
  }

  /** `GET /media/{media-id}` */
  getMedia(mediaId: string, options: RequestOptions = {}): Promise<ApiResponse<MediaEntry>> {
    return this.response<MediaEntry>("GET", joinPath("media", segment(mediaId)), {}, options);
  }

  /** `GET /media/{media-id}/comments` */
  getMediaComments(mediaId: string, options: RequestOptions = {}): Promise<ApiResponse<readonly CommentEntry[]>> {
    return this.response<readonly CommentEntry[]>("GET", joinPath("media", segment(mediaId), "comments"), {}, options);
  }

  /** `POST /media/{media-id}/comments` */
  createMediaComment(mediaId: string, text: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.response("POST", joinPath("media", segment(mediaId), "comments"), { text }, options);
  }

  /** `DELETE /media/{media-id}/comments/{comment-id}` */
  deleteMediaComment(mediaId: string, commentId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.response(
      "DELETE",
      joinPath("media", segment(mediaId), "comments", segment(commentId)),
      {},
      options
    );
  }

  /** `DELETE /media/{media-id}/likes` */
  deleteMediaLike(mediaId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.response("DELETE", joinPath("media", segment(mediaId), "likes"), {}, options);
  }

  /** `GET /media/{media-id}/likes` */
  getMediaLikes(mediaId: string, options: RequestOptions = {}): Promise<ApiResponse<readonly UserShortInfo[]>> {
    return this.response<readonly UserShortInfo[]>("GET", joinPath("media", segment(mediaId), "likes"), {}, options);
  }

  /** `POST /media/{media-id}/likes` */
  createMediaLike(mediaId: string, options: RequestOptions = {}): Promise<ApiResponse> {
    return this.response("POST", joinPath("media", segment(mediaId), "likes"), {}, options);
  }

  /** `GET /tags/search` */
  searchTags(q: string, options: RequestOptions = {}): Promise<ApiResponse<readonly TagInfo[]>> {
    return this.response<readonly TagInfo[]>("GET", "/tags/search", { q }, options);
  }

  /** `GET /tags/{tag-name}` */
  getTag(tagName: string, options: RequestOptions = {}): Promise<ApiResponse<TagInfo>> {
    return this.response<TagInfo>("GET", joinPath("tags", segment(tagName)), {}, options);
  }

  /** `GET /tags/{tag-name}/media/recent` */
  getTagMediaRecent(
    tagName: string,
    params: { readonly count?: number; readonly min_tag_id?: string; readonly max_tag_id?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>(
      "GET",
      joinPath("tags", segment(tagName), "media", "recent"),
      { ...params },
      options
    );
  }

  /** `GET /users/search` */
  searchUsers(
    q: string,
    params: { readonly count?: number } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly UserShortInfo[]>> {
    return this.response<readonly UserShortInfo[]>("GET", "/users/search", { q, count: params.count }, options);
  }

  /** `GET /users/self/feed` (deprecated upstream). */
  getSelfFeed(params: PagingParams = {}, options: RequestOptions = {}): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>("GET", "/users/self/feed", { ...params }, options);
  }

  /** `GET /users/self/media/liked` */
  getSelfMediaLiked(
    params: { readonly count?: number; readonly max_like_id?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>("GET", "/users/self/media/liked", { ...params }, options);
  }

  /** `GET /users/self/requested-by` */
  getSelfRequestedBy(options: RequestOptions = {}): Promise<ApiResponse<readonly UserShortInfo[]>> {
    return this.response<readonly UserShortInfo[]>("GET", "/users/self/requested-by", {}, options);
  }

  /** `GET /users/{user-id}` */
  getUser(userId: string, options: RequestOptions = {}): Promise<ApiResponse<UserInfo>> {
    return this.response<UserInfo>("GET", joinPath("users", segment(userId)), {}, options);
  }

  /** `GET /users/{user-id}/followed-by` */
  getUserFollowedBy(userId: string, options: RequestOptions = {}): Promise<ApiResponse<readonly UserShortInfo[]>> {
    return this.response<readonly UserShortInfo[]>(
      "GET",
      joinPath("users", segment(userId), "followed-by"),
      {},
      options
    );
  }

  /** `GET /users/{user-id}/follows` */
  getUserFollows(userId: string, options: RequestOptions = {}): Promise<ApiResponse<readonly UserShortInfo[]>> {
    return this.response<readonly UserShortInfo[]>("GET", joinPath("users", segment(userId), "follows"), {}, options);
  }

  /** `GET /users/{user-id}/media/recent` */
  getUserMediaRecent(
    userId: string,
    params: {
      readonly count?: number;
      readonly max_timestamp?: number;
      readonly min_timestamp?: number;
      readonly min_id?: string;
      readonly max_id?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<readonly MediaEntry[]>> {
    return this.response<readonly MediaEntry[]>(
      "GET",
      joinPath("users", segment(userId), "media", "recent"),
      { ...params },
      options
    );
  }

  /** `GET /users/{user-id}/relationship` */
  getUserRelationship(userId: string, options: RequestOptions = {}): Promise<ApiResponse<RelationshipInfo>> {
    return this.response<RelationshipInfo>("GET", joinPath("users", segment(userId), "relationship"), {}, options);
  }

  /** `POST /users/{user-id}/relationship` */
  setUserRelationship(
    userId: string,
    action: RelationshipAction,
    options: RequestOptions = {}
  ): Promise<ApiResponse<{ readonly outgoing_status?: string }>> {
    return this.response<{ readonly outgoing_status?: string }>(
      "POST",
      joinPath("users", segment(userId), "relationship"),
      { action },
      options
    );
  }

  private response<T = Json>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<ApiResponse<T>>(method, path, query, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, access_token: this.accessToken });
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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

/** Actions accepted by `POST /users/{user-id}/relationship`. */
export type RelationshipAction = "follow" | "unfollow" | "block" | "unblock" | "approve" | "ignore";

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
