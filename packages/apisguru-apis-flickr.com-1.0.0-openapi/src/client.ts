/**
 * Zero-dependency TypeScript SDK for the Flickr API
 * (`apisguru-apis-flickr.com-1.0.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`,
 * `AbortController` and `FormData` (upload only).
 */

import {
  assertSafeRequestPath,
  parseJsonSafely,
  redactSecrets,
  safeQueryEntries,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * 100% of the operations defined in the Flickr OpenAPI document
 * (`specs/valid/apisguru-apis-flickr.com-1.0.0-openapi.json`).
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/oauth/access_token", operationId: "getAccessToken" },
  { method: "GET", path: "/oauth/request_token", operationId: "getRequestToken" },
  { method: "GET", path: "/rest?method=flickr.favorites.getContext", operationId: "getFavoritesContextByID" },
  { method: "GET", path: "/rest?method=flickr.favorites.getList", operationId: "getFavoritesByPersonID" },
  { method: "GET", path: "/rest?method=flickr.galleries.getPhotos", operationId: "getGalleryPhotosByID" },
  {
    method: "GET",
    path: "/rest?method=flickr.groups.discuss.replies.getInfo",
    operationId: "getGroupTopicRepliesByID",
  },
  {
    method: "GET",
    path: "/rest?method=flickr.groups.discuss.topics.getInfo",
    operationId: "getGroupTopicByID",
  },
  {
    method: "GET",
    path: "/rest?method=flickr.groups.discuss.topics.getList",
    operationId: "getGroupDiscussionsByID",
  },
  { method: "GET", path: "/rest?method=flickr.groups.getInfo", operationId: "getGroupByID" },
  { method: "GET", path: "/rest?method=flickr.groups.pools.getContext", operationId: "getGroupPoolContextByID" },
  { method: "GET", path: "/rest?method=flickr.groups.pools.getPhotos", operationId: "getGroupPhotosByID" },
  { method: "GET", path: "/rest?method=flickr.people.getInfo", operationId: "getPersonByID" },
  { method: "GET", path: "/rest?method=flickr.people.getPhotos", operationId: "getMediaByPersonID" },
  { method: "GET", path: "/rest?method=flickr.photolist.getContext", operationId: "getPhotolistContextByID" },
  { method: "GET", path: "/rest?method=flickr.photos.getContext", operationId: "getPhotostreamContextByID" },
  { method: "GET", path: "/rest?method=flickr.photos.getExif", operationId: "getPhotoExifByID" },
  { method: "GET", path: "/rest?method=flickr.photos.getInfo", operationId: "getPhotoByID" },
  { method: "GET", path: "/rest?method=flickr.photos.getSizes", operationId: "getPhotoSizesByID" },
  { method: "GET", path: "/rest?method=flickr.photos.licenses.getInfo", operationId: "getLicenseByID" },
  { method: "GET", path: "/rest?method=flickr.photos.search", operationId: "getMediaBySearch" },
  { method: "GET", path: "/rest?method=flickr.photosets.getContext", operationId: "getAlbumContextByID" },
  { method: "GET", path: "/rest?method=flickr.photosets.getList", operationId: "getAlbumsByPersonID" },
  { method: "GET", path: "/rest?method=flickr.photosets.getPhotos", operationId: "getAlbumByID" },
  { method: "GET", path: "/rest?method=flickr.test.echo", operationId: "echo" },
  { method: "POST", path: "/upload", operationId: "uploadPhoto" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Wrapper used by Flickr for attributes carrying their value in `_content`. */
export interface ContentWrapper {
  readonly _content?: string;
}

/** A Flickr context photo (previous/next navigation). */
export interface ContextPhoto {
  readonly id?: string;
  readonly owner?: string;
  readonly secret?: string;
  readonly server?: string;
  readonly farm?: string;
  readonly title?: string;
  readonly url?: string;
  readonly thumb?: string;
  readonly media?: string;
  readonly license?: number;
  readonly is_faved?: boolean;
  readonly safe?: boolean;
}

/** A photo returned by the Flickr REST API. */
export interface Photo {
  readonly id?: string;
  readonly owner?: { readonly nsid?: string; readonly username?: string; readonly realname?: string };
  readonly secret?: string;
  readonly server?: string;
  readonly farm?: string;
  readonly title?: ContentWrapper;
  readonly description?: ContentWrapper;
  readonly ispublic?: boolean;
  readonly isfriend?: boolean;
  readonly isfamily?: boolean;
  readonly license?: string;
  readonly media?: string;
  readonly rotation?: string;
  readonly views?: string;
  readonly dateuploaded?: string;
  readonly tags?: { readonly tag?: readonly PhotoTag[] };
  readonly urls?: { readonly url?: readonly UrlEntry[] };
}

/** A tag attached to a photo. */
export interface PhotoTag {
  readonly id?: string;
  readonly author?: string;
  readonly authorname?: string;
  readonly raw?: string;
  readonly machine_tag?: boolean;
  readonly _content?: string;
}

/** A photo URL entry. */
export interface UrlEntry {
  readonly type?: string;
  readonly _content?: string;
}

/** An album (photoset) returned by `flickr.photosets.getList`. */
export interface Album {
  readonly id?: string;
  readonly primary?: string;
  readonly secret?: string;
  readonly server?: string;
  readonly farm?: string;
  readonly photos?: number;
  readonly videos?: number;
  readonly title?: string;
  readonly description?: string;
  readonly count_views?: number;
  readonly count_comments?: number;
  readonly can_comment?: boolean;
  readonly date_create?: number;
  readonly date_update?: number;
}

/** A downloadable size of a photo. */
export interface Size {
  readonly label?: string;
  readonly width?: number;
  readonly height?: number;
  readonly source?: string;
  readonly url?: string;
  readonly media?: string;
}

/** A license entry returned by `flickr.photos.licenses.getInfo`. */
export interface License {
  readonly id?: number;
  readonly name?: string;
  readonly url?: string;
}

/** A group discussion topic. */
export interface Topic {
  readonly id?: string;
  readonly subject?: string;
  readonly message?: ContentWrapper;
  readonly author?: string;
  readonly authorname?: string;
  readonly author_is_deleted?: boolean;
  readonly author_path_alias?: string;
  readonly role?: string;
  readonly iconfarm?: string;
  readonly iconserver?: string;
  readonly count_replies?: number;
  readonly can_edit?: boolean;
  readonly can_delete?: boolean;
  readonly can_reply?: boolean;
  readonly is_pro?: boolean;
  readonly is_locked?: boolean;
  readonly is_sticky?: boolean;
  readonly datecreate?: string;
  readonly datelastpost?: string;
  readonly lastedit?: string;
  readonly last_reply?: string;
}

/** A reply inside a group discussion topic. */
export interface TopicReply {
  readonly id?: string;
  readonly message?: ContentWrapper;
  readonly author?: string;
  readonly authorname?: string;
  readonly author_is_deleted?: boolean;
  readonly author_path_alias?: string;
  readonly can_edit?: boolean;
  readonly can_delete?: boolean;
  readonly is_pro?: boolean;
  readonly iconfarm?: string;
  readonly iconserver?: string;
  readonly datecreate?: string;
  readonly lastedit?: string;
}

/** A Flickr group. */
export interface Group {
  readonly id?: string;
  readonly iconserver?: string;
  readonly iconfarm?: string;
  readonly lang?: string;
  readonly ispoolmoderated?: boolean;
  readonly name?: ContentWrapper;
  readonly description?: ContentWrapper;
  readonly rules?: ContentWrapper;
  readonly members?: ContentWrapper;
  readonly privacy?: ContentWrapper;
  readonly pool_count?: ContentWrapper;
  readonly topic_count?: ContentWrapper;
  readonly path_alias?: string;
  readonly is_admin?: boolean;
  readonly is_member?: boolean;
  readonly is_moderator?: boolean;
  readonly pool_rows?: number;
}

/** A Flickr person (user profile). */
export interface Person {
  readonly id?: string;
  readonly nsid?: string;
  readonly username?: ContentWrapper;
  readonly realname?: ContentWrapper;
  readonly location?: ContentWrapper;
  readonly description?: ContentWrapper;
  readonly photosurl?: ContentWrapper;
  readonly profileurl?: ContentWrapper;
  readonly mobileurl?: ContentWrapper;
  readonly photos?: {
    readonly count?: ContentWrapper;
    readonly views?: ContentWrapper;
    readonly firstdate?: ContentWrapper;
    readonly firstdatetaken?: ContentWrapper;
  };
  readonly ispro?: boolean;
  readonly is_ad_free?: boolean;
  readonly has_stats?: boolean;
  readonly can_buy_pro?: boolean;
  readonly expire?: boolean;
  readonly iconfarm?: string;
  readonly iconserver?: string;
  readonly path_alias?: string;
  readonly user_secret?: string;
  readonly yintl?: string;
  readonly timezone?: { readonly label?: string; readonly offset?: string; readonly timezone_id?: string };
}

/** OAuth credential pair returned by the token endpoints. */
export interface OAuthTokenResponse {
  readonly oauth_token?: string;
  readonly oauth_token_secret?: string;
  readonly oauth_callback_confirmed?: string;
  readonly fullname?: string;
  readonly username?: string;
  readonly user_nsid?: string;
}

/** Previous/next navigation for a photo inside a collection. */
export interface ContextResponse {
  readonly count?: ContentWrapper;
  readonly prevphoto?: ContextPhoto;
  readonly nextphoto?: ContextPhoto;
  readonly stat?: string;
}

/** Paginated list of photos. */
export interface PhotoPageResponse {
  readonly page?: number;
  readonly pages?: number;
  readonly perpage?: number;
  readonly total?: number;
  readonly photos?: readonly Photo[];
}

/** Photos of a gallery. */
export interface GalleryPhotosResponse {
  readonly photos?: readonly Photo[];
}

/** Photos of a group pool. */
export interface GroupPoolPhotosResponse {
  readonly photos?: readonly Photo[];
}

/** Single discussion reply envelope. */
export interface GroupTopicRepliesResponse {
  readonly reply?: TopicReply;
  readonly stat?: string;
}

/** Single discussion topic envelope. */
export interface GroupTopicResponse {
  readonly topic?: Topic;
  readonly stat?: string;
}

/** Paginated list of group discussion topics. */
export interface GroupTopicsResponse {
  readonly page?: number;
  readonly pages?: number;
  readonly per_page?: number;
  readonly total?: number;
  readonly topics?: readonly Topic[];
  readonly name?: string;
  readonly members?: number;
  readonly privacy?: number;
  readonly lang?: string;
  readonly ispoolmoderated?: boolean;
  readonly iconfarm?: number;
  readonly iconserver?: number;
}

/** Single group envelope. */
export interface GroupResponse {
  readonly group?: Group;
  readonly stat?: string;
}

/** Single person envelope. */
export interface PersonResponse {
  readonly person?: Person;
  readonly stat?: string;
}

/** Single photo envelope. */
export interface PhotoResponse {
  readonly photo?: Photo;
  readonly stat?: string;
}

/** One EXIF record of a photo. */
export interface ExifEntry {
  readonly tagspace?: string;
  readonly tagspaceid?: string;
  readonly tag?: string;
  readonly label?: string;
  readonly raw?: ContentWrapper;
}

/** EXIF/TIFF/GPS payload of a photo. */
export interface PhotoExifResponse {
  readonly photo?: {
    readonly id?: string;
    readonly secret?: string;
    readonly server?: string;
    readonly farm?: string;
    readonly camera?: string;
    readonly exif?: readonly ExifEntry[];
  };
  readonly stat?: string;
}

/** Size collection of a photo. */
export interface SizeCollection {
  readonly canblog?: number;
  readonly canprint?: number;
  readonly candownload?: number;
  readonly sizes?: readonly Size[];
}

/** Sizes payload of a photo. */
export interface PhotoSizesResponse {
  readonly sizes?: SizeCollection;
  readonly stat?: string;
}

/** License catalogue. */
export interface LicenseResponse {
  readonly licenses?: { readonly license?: readonly License[] };
  readonly stat?: string;
}

/** Paginated list of albums. */
export interface AlbumPageResponse {
  readonly page?: number;
  readonly pages?: number;
  readonly perpage?: number;
  readonly total?: number;
  readonly photosets?: readonly Album[];
}

/** Photos of a single album. */
export interface AlbumPhotosResponse {
  readonly photoset?: readonly Photo[];
}

/** Echo payload of `flickr.test.echo`. */
export interface EchoResponse {
  readonly echo?: ContentWrapper;
}

/** Result of a photo upload. */
export interface UploadResponse {
  readonly stat?: string;
  readonly photo_id?: string;
}

/** Constructor options for {@link FlickrClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api_key` query parameter applied to authenticated methods. */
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

/** Parameters of `GET /oauth/access_token`. */
export type AccessTokenParams = {
  oauth_consumer_key: string;
  oauth_nonce: string;
  oauth_timestamp: string;
  oauth_signature_method: string;
  oauth_version: string;
  oauth_signature: string;
  oauth_verifier: string;
  oauth_token: string;
};

/** Parameters of `GET /oauth/request_token`. */
export type RequestTokenParams = {
  oauth_consumer_key: string;
  oauth_nonce: string;
  oauth_timestamp: string;
  oauth_signature_method: string;
  oauth_version: string;
  oauth_signature: string;
  oauth_callback: string;
};

/** Parameters of `GET /rest?method=flickr.favorites.getContext`. */
export type FavoritesContextParams = { api_key?: string; photo_id: string; user_id?: string };

/** Parameters of `GET /rest?method=flickr.favorites.getList`. */
export type FavoritesListParams = {
  api_key?: string;
  user_id: string;
  min_fave_date?: number;
  max_fave_date?: number;
  page?: number;
  per_page?: number;
};

/** Parameters of `GET /rest?method=flickr.galleries.getPhotos`. */
export type GalleryPhotosParams = { api_key?: string; gallery_id: string };

/** Parameters of `GET /rest?method=flickr.groups.discuss.replies.getInfo`. */
export type GroupTopicRepliesParams = {
  api_key?: string;
  group_id?: string;
  topic_id: string;
  reply_id: string;
};

/** Parameters of `GET /rest?method=flickr.groups.discuss.topics.getInfo`. */
export type GroupTopicParams = { api_key?: string; group_id?: string; topic_id: string };

/** Parameters of `GET /rest?method=flickr.groups.discuss.topics.getList`. */
export type GroupDiscussionsParams = {
  api_key?: string;
  group_id?: string;
  page?: number;
  per_page?: number;
};

/** Parameters of `GET /rest?method=flickr.groups.getInfo`. */
export type GroupInfoParams = { api_key?: string; group_id?: string; group_path_alias?: string; lang?: string };

/** Parameters of `GET /rest?method=flickr.groups.pools.getContext`. */
export type GroupPoolContextParams = { api_key?: string; photo_id: string; group_id?: string };

/** Parameters of `GET /rest?method=flickr.groups.pools.getPhotos`. */
export type GroupPoolPhotosParams = { api_key?: string; group_id?: string };

/** Parameters of `GET /rest?method=flickr.people.getInfo`. */
export type PersonInfoParams = { api_key?: string; user_id?: string };

/** Parameters of `GET /rest?method=flickr.people.getPhotos`. */
export type PersonPhotosParams = {
  api_key?: string;
  user_id: string;
  safe_search?: number;
  min_upload_date?: number;
  max_upload_date?: number;
  min_taken_date?: number;
  max_taken_date?: number;
  content_type?: number;
  privacy_filter?: number;
  page?: number;
  per_page?: number;
};

/** Parameters of `GET /rest?method=flickr.photolist.getContext`. */
export type PhotolistContextParams = { api_key?: string; photo_id: string; photolist_id: string };

/** Parameters of `GET /rest?method=flickr.photos.getContext`. */
export type PhotostreamContextParams = { api_key?: string; photo_id: string };

/** Parameters of `GET /rest?method=flickr.photos.getExif`. */
export type PhotoExifParams = { api_key?: string; photo_id: string; secret?: string };

/** Parameters of `GET /rest?method=flickr.photos.getInfo`. */
export type PhotoInfoParams = { api_key?: string; photo_id: string };

/** Parameters of `GET /rest?method=flickr.photos.getSizes`. */
export type PhotoSizesParams = { api_key?: string; photo_id: string };

/** Parameters of `GET /rest?method=flickr.photos.licenses.getInfo`. */
export type PhotoLicensesParams = { api_key?: string };

/** Parameters of `GET /rest?method=flickr.photos.search`. */
export type PhotoSearchParams = {
  api_key?: string;
  text?: string;
  tags?: string;
  user_id?: string;
  min_upload_date?: string;
  max_upload_date?: string;
  min_taken_date?: string;
  max_taken_date?: string;
  license?: string;
  sort?: string;
  privacy_filter?: number;
  bbox?: string;
  accuracy?: string;
  safe_search?: number;
  content_type?: number;
  machine_tags?: string;
  machine_tag_mode?: string;
  group_id?: string;
  contacts?: string;
  woe_id?: string;
  place_id?: string;
  media?: string;
  has_geo?: string;
  geo_context?: string;
  lat?: string;
  lon?: string;
  radius?: number;
  radius_units?: string;
  is_commons?: boolean;
  in_gallery?: boolean;
  is_getty?: boolean;
  per_page?: number;
  page?: number;
};

/** Parameters of `GET /rest?method=flickr.photosets.getContext`. */
export type AlbumContextParams = { api_key?: string; photo_id: string; photoset_id?: string };

/** Parameters of `GET /rest?method=flickr.photosets.getList`. */
export type AlbumListParams = { api_key?: string; user_id: string; page?: number; per_page?: number };

/** Parameters of `GET /rest?method=flickr.photosets.getPhotos`. */
export type AlbumPhotosParams = { api_key?: string; photoset_id: string };

/** Parameters of `GET /rest?method=flickr.test.echo`. */
export type EchoParams = { api_key?: string; echo?: string };

/** Parameters of `POST /upload` (multipart/form-data). */
export type UploadPhotoParams = {
  api_key?: string;
  photo: Blob;
  file_name?: string;
  title?: string;
  description?: string;
  tags?: string;
  is_public?: "0" | "1";
  is_friend?: "0" | "1";
  is_family?: "0" | "1";
  safety_level?: "1" | "2" | "3";
  content_type?: "1" | "2" | "3";
  hidden?: "1" | "2";
};

const DEFAULT_BASE_URL = "https://api.flickr.com/services";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);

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
    return parseJsonSafely(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function isFormData(body: BodyInit): boolean {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

/**
 * Typed client for the Flickr API.
 *
 * @example
 * const client = new FlickrClient({ apiKey: process.env.FLICKR_API_KEY });
 * const photo = await client.getPhotoByID({ photo_id: "123" });
 */
export class FlickrClient {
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

  /**
   * Build a same-origin URL for a known endpoint path. The path may embed its
   * own query string (Flickr styles REST calls as `/rest?method=...`).
   *
   * Hardened against SSRF (origin pinning, protocol allow-list, credential and
   * fragment rejection), path traversal (encoded or plain, via URL
   * normalisation inside the pinned origin) and prototype pollution (only own
   * enumerable query keys are copied).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (!ALLOWED_PROTOCOLS.has(baseUrl.protocol)) {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are rejected");
    }
    assertSafeRequestPath(path);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const marker = relative.indexOf("?");
    const rawPath = marker < 0 ? relative : relative.slice(0, marker);
    const rawQuery = marker < 0 ? "" : relative.slice(marker + 1);
    const url = new URL(`${base}${rawPath}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("Credentials in request URL are rejected");
    }
    url.hash = "";
    if (rawQuery.length > 0) {
      for (const [key, value] of new URLSearchParams(rawQuery)) {
        url.searchParams.append(key, value);
      }
    }
    for (const [key, value] of safeQueryEntries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /oauth/access_token` - returns an access token. */
  getAccessToken(params: AccessTokenParams, options: RequestOptions = {}): Promise<OAuthTokenResponse> {
    return this.request<OAuthTokenResponse>(
      "GET",
      "/oauth/access_token",
      {
        oauth_consumer_key: params.oauth_consumer_key,
        oauth_nonce: params.oauth_nonce,
        oauth_timestamp: params.oauth_timestamp,
        oauth_signature_method: params.oauth_signature_method,
        oauth_version: params.oauth_version,
        oauth_signature: params.oauth_signature,
        oauth_verifier: params.oauth_verifier,
        oauth_token: params.oauth_token,
      },
      options
    );
  }

  /** `GET /oauth/request_token` - returns an oauth token and token secret. */
  getRequestToken(params: RequestTokenParams, options: RequestOptions = {}): Promise<OAuthTokenResponse> {
    return this.request<OAuthTokenResponse>(
      "GET",
      "/oauth/request_token",
      {
        oauth_consumer_key: params.oauth_consumer_key,
        oauth_nonce: params.oauth_nonce,
        oauth_timestamp: params.oauth_timestamp,
        oauth_signature_method: params.oauth_signature_method,
        oauth_version: params.oauth_version,
        oauth_signature: params.oauth_signature,
        oauth_callback: params.oauth_callback,
      },
      options
    );
  }

  /** `GET /rest?method=flickr.favorites.getContext` - next/previous favorites of a photo. */
  getFavoritesContextByID(params: FavoritesContextParams, options: RequestOptions = {}): Promise<ContextResponse> {
    return this.request<ContextResponse>(
      "GET",
      "/rest?method=flickr.favorites.getContext",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, user_id: params.user_id },
      options
    );
  }

  /** `GET /rest?method=flickr.favorites.getList` - favorite photos of a user. */
  getFavoritesByPersonID(params: FavoritesListParams, options: RequestOptions = {}): Promise<PhotoPageResponse> {
    return this.request<PhotoPageResponse>(
      "GET",
      "/rest?method=flickr.favorites.getList",
      {
        api_key: params.api_key ?? this.apiKey,
        user_id: params.user_id,
        min_fave_date: params.min_fave_date,
        max_fave_date: params.max_fave_date,
        page: params.page,
        per_page: params.per_page,
      },
      options
    );
  }

  /** `GET /rest?method=flickr.galleries.getPhotos` - photos of a gallery. */
  getGalleryPhotosByID(params: GalleryPhotosParams, options: RequestOptions = {}): Promise<GalleryPhotosResponse> {
    return this.request<GalleryPhotosResponse>(
      "GET",
      "/rest?method=flickr.galleries.getPhotos",
      { api_key: params.api_key ?? this.apiKey, gallery_id: params.gallery_id },
      options
    );
  }

  /** `GET /rest?method=flickr.groups.discuss.replies.getInfo` - a group topic reply. */
  getGroupTopicRepliesByID(
    params: GroupTopicRepliesParams,
    options: RequestOptions = {}
  ): Promise<GroupTopicRepliesResponse> {
    return this.request<GroupTopicRepliesResponse>(
      "GET",
      "/rest?method=flickr.groups.discuss.replies.getInfo",
      {
        api_key: params.api_key ?? this.apiKey,
        group_id: params.group_id,
        topic_id: params.topic_id,
        reply_id: params.reply_id,
      },
      options
    );
  }

  /** `GET /rest?method=flickr.groups.discuss.topics.getInfo` - a group topic. */
  getGroupTopicByID(params: GroupTopicParams, options: RequestOptions = {}): Promise<GroupTopicResponse> {
    return this.request<GroupTopicResponse>(
      "GET",
      "/rest?method=flickr.groups.discuss.topics.getInfo",
      { api_key: params.api_key ?? this.apiKey, group_id: params.group_id, topic_id: params.topic_id },
      options
    );
  }

  /** `GET /rest?method=flickr.groups.discuss.topics.getList` - topics of a group. */
  getGroupDiscussionsByID(
    params: GroupDiscussionsParams = {},
    options: RequestOptions = {}
  ): Promise<GroupTopicsResponse> {
    return this.request<GroupTopicsResponse>(
      "GET",
      "/rest?method=flickr.groups.discuss.topics.getList",
      {
        api_key: params.api_key ?? this.apiKey,
        group_id: params.group_id,
        page: params.page,
        per_page: params.per_page,
      },
      options
    );
  }

  /** `GET /rest?method=flickr.groups.getInfo` - information about a group. */
  getGroupByID(params: GroupInfoParams = {}, options: RequestOptions = {}): Promise<GroupResponse> {
    return this.request<GroupResponse>(
      "GET",
      "/rest?method=flickr.groups.getInfo",
      {
        api_key: params.api_key ?? this.apiKey,
        group_id: params.group_id,
        group_path_alias: params.group_path_alias,
        lang: params.lang,
      },
      options
    );
  }

  /** `GET /rest?method=flickr.groups.pools.getContext` - next/previous photos in a pool. */
  getGroupPoolContextByID(
    params: GroupPoolContextParams,
    options: RequestOptions = {}
  ): Promise<ContextResponse> {
    return this.request<ContextResponse>(
      "GET",
      "/rest?method=flickr.groups.pools.getContext",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, group_id: params.group_id },
      options
    );
  }

  /** `GET /rest?method=flickr.groups.pools.getPhotos` - pool photos of a group. */
  getGroupPhotosByID(params: GroupPoolPhotosParams = {}, options: RequestOptions = {}): Promise<GroupPoolPhotosResponse> {
    return this.request<GroupPoolPhotosResponse>(
      "GET",
      "/rest?method=flickr.groups.pools.getPhotos",
      { api_key: params.api_key ?? this.apiKey, group_id: params.group_id },
      options
    );
  }

  /** `GET /rest?method=flickr.people.getInfo` - a person. */
  getPersonByID(params: PersonInfoParams = {}, options: RequestOptions = {}): Promise<PersonResponse> {
    return this.request<PersonResponse>(
      "GET",
      "/rest?method=flickr.people.getInfo",
      { api_key: params.api_key ?? this.apiKey, user_id: params.user_id },
      options
    );
  }

  /** `GET /rest?method=flickr.people.getPhotos` - photostream of a user. */
  getMediaByPersonID(params: PersonPhotosParams, options: RequestOptions = {}): Promise<PhotoPageResponse> {
    return this.request<PhotoPageResponse>(
      "GET",
      "/rest?method=flickr.people.getPhotos",
      {
        api_key: params.api_key ?? this.apiKey,
        user_id: params.user_id,
        safe_search: params.safe_search,
        min_upload_date: params.min_upload_date,
        max_upload_date: params.max_upload_date,
        min_taken_date: params.min_taken_date,
        max_taken_date: params.max_taken_date,
        content_type: params.content_type,
        privacy_filter: params.privacy_filter,
        page: params.page,
        per_page: params.per_page,
      },
      options
    );
  }

  /** `GET /rest?method=flickr.photolist.getContext` - next/previous photos in a photo list. */
  getPhotolistContextByID(
    params: PhotolistContextParams,
    options: RequestOptions = {}
  ): Promise<ContextResponse> {
    return this.request<ContextResponse>(
      "GET",
      "/rest?method=flickr.photolist.getContext",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, photolist_id: params.photolist_id },
      options
    );
  }

  /** `GET /rest?method=flickr.photos.getContext` - next/previous photos in a photostream. */
  getPhotostreamContextByID(
    params: PhotostreamContextParams,
    options: RequestOptions = {}
  ): Promise<ContextResponse> {
    return this.request<ContextResponse>(
      "GET",
      "/rest?method=flickr.photos.getContext",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id },
      options
    );
  }

  /** `GET /rest?method=flickr.photos.getExif` - EXIF/TIFF/GPS tags of a photo. */
  getPhotoExifByID(params: PhotoExifParams, options: RequestOptions = {}): Promise<PhotoExifResponse> {
    return this.request<PhotoExifResponse>(
      "GET",
      "/rest?method=flickr.photos.getExif",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, secret: params.secret },
      options
    );
  }

  /** `GET /rest?method=flickr.photos.getInfo` - a photo. */
  getPhotoByID(params: PhotoInfoParams, options: RequestOptions = {}): Promise<PhotoResponse> {
    return this.request<PhotoResponse>(
      "GET",
      "/rest?method=flickr.photos.getInfo",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id },
      options
    );
  }

  /** `GET /rest?method=flickr.photos.getSizes` - sizes of a photo. */
  getPhotoSizesByID(params: PhotoSizesParams, options: RequestOptions = {}): Promise<PhotoSizesResponse> {
    return this.request<PhotoSizesResponse>(
      "GET",
      "/rest?method=flickr.photos.getSizes",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id },
      options
    );
  }

  /** `GET /rest?method=flickr.photos.licenses.getInfo` - available photo licenses. */
  getLicenseByID(params: PhotoLicensesParams = {}, options: RequestOptions = {}): Promise<LicenseResponse> {
    return this.request<LicenseResponse>(
      "GET",
      "/rest?method=flickr.photos.licenses.getInfo",
      { api_key: params.api_key ?? this.apiKey },
      options
    );
  }

  /** `GET /rest?method=flickr.photos.search` - photos matching some criteria. */
  getMediaBySearch(params: PhotoSearchParams = {}, options: RequestOptions = {}): Promise<PhotoPageResponse> {
    return this.request<PhotoPageResponse>(
      "GET",
      "/rest?method=flickr.photos.search",
      {
        api_key: params.api_key ?? this.apiKey,
        text: params.text,
        tags: params.tags,
        user_id: params.user_id,
        min_upload_date: params.min_upload_date,
        max_upload_date: params.max_upload_date,
        min_taken_date: params.min_taken_date,
        max_taken_date: params.max_taken_date,
        license: params.license,
        sort: params.sort,
        privacy_filter: params.privacy_filter,
        bbox: params.bbox,
        accuracy: params.accuracy,
        safe_search: params.safe_search,
        content_type: params.content_type,
        machine_tags: params.machine_tags,
        machine_tag_mode: params.machine_tag_mode,
        group_id: params.group_id,
        contacts: params.contacts,
        woe_id: params.woe_id,
        place_id: params.place_id,
        media: params.media,
        has_geo: params.has_geo,
        geo_context: params.geo_context,
        lat: params.lat,
        lon: params.lon,
        radius: params.radius,
        radius_units: params.radius_units,
        is_commons: params.is_commons,
        in_gallery: params.in_gallery,
        is_getty: params.is_getty,
        per_page: params.per_page,
        page: params.page,
      },
      options
    );
  }

  /** `GET /rest?method=flickr.photosets.getContext` - next/previous photos in a set. */
  getAlbumContextByID(params: AlbumContextParams, options: RequestOptions = {}): Promise<ContextResponse> {
    return this.request<ContextResponse>(
      "GET",
      "/rest?method=flickr.photosets.getContext",
      { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, photoset_id: params.photoset_id },
      options
    );
  }

  /** `GET /rest?method=flickr.photosets.getList` - albums of a user. */
  getAlbumsByPersonID(params: AlbumListParams, options: RequestOptions = {}): Promise<AlbumPageResponse> {
    return this.request<AlbumPageResponse>(
      "GET",
      "/rest?method=flickr.photosets.getList",
      { api_key: params.api_key ?? this.apiKey, user_id: params.user_id, page: params.page, per_page: params.per_page },
      options
    );
  }

  /** `GET /rest?method=flickr.photosets.getPhotos` - photos of an album. */
  getAlbumByID(params: AlbumPhotosParams, options: RequestOptions = {}): Promise<AlbumPhotosResponse> {
    return this.request<AlbumPhotosResponse>(
      "GET",
      "/rest?method=flickr.photosets.getPhotos",
      { api_key: params.api_key ?? this.apiKey, photoset_id: params.photoset_id },
      options
    );
  }

  /** `GET /rest?method=flickr.test.echo` - echoes the input parameters back. */
  echo(params: EchoParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>(
      "GET",
      "/rest?method=flickr.test.echo",
      { api_key: params.api_key ?? this.apiKey, echo: params.echo },
      options
    );
  }

  /** `POST /upload` - uploads a new photo to Flickr (multipart/form-data). */
  uploadPhoto(params: UploadPhotoParams, options: RequestOptions = {}): Promise<UploadResponse> {
    const form = new FormData();
    form.append("api_key", params.api_key ?? this.apiKey ?? "");
    form.append("photo", params.photo, params.file_name ?? "photo.bin");
    const fields: readonly (readonly [string, string | undefined])[] = [
      ["title", params.title],
      ["description", params.description],
      ["tags", params.tags],
      ["is_public", params.is_public],
      ["is_friend", params.is_friend],
      ["is_family", params.is_family],
      ["safety_level", params.safety_level],
      ["content_type", params.content_type],
      ["hidden", params.hidden],
    ];
    for (const [key, value] of fields) {
      if (value !== undefined) {
        form.append(key, value);
      }
    }
    return this.request<UploadResponse>("POST", "/upload", {}, options, form);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: BodyInit
  ): Promise<T> {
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
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined && !isFormData(body)) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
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
    throw new Error(redactSecrets(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new FlickrClient(options)`. */
export function createClient(options: ClientOptions = {}): FlickrClient {
  return new FlickrClient(options);
}
