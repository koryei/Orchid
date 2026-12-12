/**
 * Zero-dependency TypeScript SDK for the Flickr API
 * (`apisguru-apis-flickr.com-1.0.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`,
 * `AbortController` and `FormData` (upload only). Shared request, retry and
 * guard helpers live in `@factory/core`.
 */

import { DEFAULT_BASE_URL, buildFlickrUrl, defaultFetch, requestFlickr } from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/client-kit";
import { ApiError, type FetchLike } from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/transport";
import type {
  ClientOptions,
  EndpointSpec,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/types";
import type {
  AccessTokenParams,
  AlbumContextParams,
  AlbumListParams,
  AlbumPhotosParams,
  EchoParams,
  FavoritesContextParams,
  FavoritesListParams,
  GalleryPhotosParams,
  GroupDiscussionsParams,
  GroupInfoParams,
  GroupPoolContextParams,
  GroupPoolPhotosParams,
  GroupTopicParams,
  GroupTopicRepliesParams,
  PersonInfoParams,
  PersonPhotosParams,
  PhotoExifParams,
  PhotoInfoParams,
  PhotoLicensesParams,
  PhotoSearchParams,
  PhotoSizesParams,
  PhotolistContextParams,
  PhotostreamContextParams,
  RequestTokenParams,
  UploadPhotoParams,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/params";
import type {
  AlbumPageResponse,
  AlbumPhotosResponse,
  ContextResponse,
  EchoResponse,
  GalleryPhotosResponse,
  GroupPoolPhotosResponse,
  GroupResponse,
  GroupTopicRepliesResponse,
  GroupTopicResponse,
  GroupTopicsResponse,
  LicenseResponse,
  OAuthTokenResponse,
  PersonResponse,
  PhotoExifResponse,
  PhotoPageResponse,
  PhotoResponse,
  PhotoSizesResponse,
  UploadResponse,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/responses";

export { ApiError };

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

const UPLOAD_FIELDS: readonly (readonly [string, string | undefined])[] = [
  ["title", undefined],
  ["description", undefined],
  ["tags", undefined],
  ["is_public", undefined],
  ["is_friend", undefined],
  ["is_family", undefined],
  ["safety_level", undefined],
  ["content_type", undefined],
  ["hidden", undefined],
];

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
    this.fetchFn = options.fetch ?? defaultFetch;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF/traversal guarded). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildFlickrUrl(this.baseUrl, path, query);
  }

  private send<T>(method: string, path: string, query: Record<string, QueryValue>, options: RequestOptions, body?: BodyInit): Promise<T> {
    return requestFlickr<T>(
      {
        baseUrl: this.baseUrl,
        apiKey: this.apiKey,
        headers: this.headers,
        timeoutMs: this.timeoutMs,
        maxRetries: this.maxRetries,
        baseDelayMs: this.baseDelayMs,
        fetchFn: this.fetchFn,
      },
      method,
      path,
      query,
      options,
      body
    );
  }

  /** `GET /oauth/access_token` - returns an access token. */
  getAccessToken(params: AccessTokenParams, options: RequestOptions = {}): Promise<OAuthTokenResponse> {
    return this.send<OAuthTokenResponse>("GET", "/oauth/access_token", { ...params }, options);
  }

  /** `GET /oauth/request_token` - returns an oauth token and token secret. */
  getRequestToken(params: RequestTokenParams, options: RequestOptions = {}): Promise<OAuthTokenResponse> {
    return this.send<OAuthTokenResponse>("GET", "/oauth/request_token", { ...params }, options);
  }

  /** `GET /rest?method=flickr.favorites.getContext` - next/previous favorites of a photo. */
  getFavoritesContextByID(params: FavoritesContextParams, options: RequestOptions = {}): Promise<ContextResponse> {
    return this.send<ContextResponse>("GET", "/rest?method=flickr.favorites.getContext", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, user_id: params.user_id }, options);
  }

  /** `GET /rest?method=flickr.favorites.getList` - favorite photos of a user. */
  getFavoritesByPersonID(params: FavoritesListParams, options: RequestOptions = {}): Promise<PhotoPageResponse> {
    return this.send<PhotoPageResponse>("GET", "/rest?method=flickr.favorites.getList", { api_key: params.api_key ?? this.apiKey, user_id: params.user_id, min_fave_date: params.min_fave_date, max_fave_date: params.max_fave_date, page: params.page, per_page: params.per_page }, options);
  }

  /** `GET /rest?method=flickr.galleries.getPhotos` - photos of a gallery. */
  getGalleryPhotosByID(params: GalleryPhotosParams, options: RequestOptions = {}): Promise<GalleryPhotosResponse> {
    return this.send<GalleryPhotosResponse>("GET", "/rest?method=flickr.galleries.getPhotos", { api_key: params.api_key ?? this.apiKey, gallery_id: params.gallery_id }, options);
  }

  /** `GET /rest?method=flickr.groups.discuss.replies.getInfo` - a group topic reply. */
  getGroupTopicRepliesByID(params: GroupTopicRepliesParams, options: RequestOptions = {}): Promise<GroupTopicRepliesResponse> {
    return this.send<GroupTopicRepliesResponse>("GET", "/rest?method=flickr.groups.discuss.replies.getInfo", { api_key: params.api_key ?? this.apiKey, group_id: params.group_id, topic_id: params.topic_id, reply_id: params.reply_id }, options);
  }

  /** `GET /rest?method=flickr.groups.discuss.topics.getInfo` - a group topic. */
  getGroupTopicByID(params: GroupTopicParams, options: RequestOptions = {}): Promise<GroupTopicResponse> {
    return this.send<GroupTopicResponse>("GET", "/rest?method=flickr.groups.discuss.topics.getInfo", { api_key: params.api_key ?? this.apiKey, group_id: params.group_id, topic_id: params.topic_id }, options);
  }

  /** `GET /rest?method=flickr.groups.discuss.topics.getList` - topics of a group. */
  getGroupDiscussionsByID(params: GroupDiscussionsParams = {}, options: RequestOptions = {}): Promise<GroupTopicsResponse> {
    return this.send<GroupTopicsResponse>("GET", "/rest?method=flickr.groups.discuss.topics.getList", { api_key: params.api_key ?? this.apiKey, group_id: params.group_id, page: params.page, per_page: params.per_page }, options);
  }

  /** `GET /rest?method=flickr.groups.getInfo` - information about a group. */
  getGroupByID(params: GroupInfoParams = {}, options: RequestOptions = {}): Promise<GroupResponse> {
    return this.send<GroupResponse>("GET", "/rest?method=flickr.groups.getInfo", { api_key: params.api_key ?? this.apiKey, group_id: params.group_id, group_path_alias: params.group_path_alias, lang: params.lang }, options);
  }

  /** `GET /rest?method=flickr.groups.pools.getContext` - next/previous photos in a pool. */
  getGroupPoolContextByID(params: GroupPoolContextParams, options: RequestOptions = {}): Promise<ContextResponse> {
    return this.send<ContextResponse>("GET", "/rest?method=flickr.groups.pools.getContext", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, group_id: params.group_id }, options);
  }

  /** `GET /rest?method=flickr.groups.pools.getPhotos` - pool photos of a group. */
  getGroupPhotosByID(params: GroupPoolPhotosParams = {}, options: RequestOptions = {}): Promise<GroupPoolPhotosResponse> {
    return this.send<GroupPoolPhotosResponse>("GET", "/rest?method=flickr.groups.pools.getPhotos", { api_key: params.api_key ?? this.apiKey, group_id: params.group_id }, options);
  }

  /** `GET /rest?method=flickr.people.getInfo` - a person. */
  getPersonByID(params: PersonInfoParams = {}, options: RequestOptions = {}): Promise<PersonResponse> {
    return this.send<PersonResponse>("GET", "/rest?method=flickr.people.getInfo", { api_key: params.api_key ?? this.apiKey, user_id: params.user_id }, options);
  }

  /** `GET /rest?method=flickr.people.getPhotos` - photostream of a user. */
  getMediaByPersonID(params: PersonPhotosParams, options: RequestOptions = {}): Promise<PhotoPageResponse> {
    return this.send<PhotoPageResponse>("GET", "/rest?method=flickr.people.getPhotos", { api_key: params.api_key ?? this.apiKey, user_id: params.user_id, safe_search: params.safe_search, min_upload_date: params.min_upload_date, max_upload_date: params.max_upload_date, min_taken_date: params.min_taken_date, max_taken_date: params.max_taken_date, content_type: params.content_type, privacy_filter: params.privacy_filter, page: params.page, per_page: params.per_page }, options);
  }

  /** `GET /rest?method=flickr.photolist.getContext` - next/previous photos in a photo list. */
  getPhotolistContextByID(params: PhotolistContextParams, options: RequestOptions = {}): Promise<ContextResponse> {
    return this.send<ContextResponse>("GET", "/rest?method=flickr.photolist.getContext", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, photolist_id: params.photolist_id }, options);
  }

  /** `GET /rest?method=flickr.photos.getContext` - next/previous photos in a photostream. */
  getPhotostreamContextByID(params: PhotostreamContextParams, options: RequestOptions = {}): Promise<ContextResponse> {
    return this.send<ContextResponse>("GET", "/rest?method=flickr.photos.getContext", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id }, options);
  }

  /** `GET /rest?method=flickr.photos.getExif` - EXIF/TIFF/GPS tags of a photo. */
  getPhotoExifByID(params: PhotoExifParams, options: RequestOptions = {}): Promise<PhotoExifResponse> {
    return this.send<PhotoExifResponse>("GET", "/rest?method=flickr.photos.getExif", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, secret: params.secret }, options);
  }

  /** `GET /rest?method=flickr.photos.getInfo` - a photo. */
  getPhotoByID(params: PhotoInfoParams, options: RequestOptions = {}): Promise<PhotoResponse> {
    return this.send<PhotoResponse>("GET", "/rest?method=flickr.photos.getInfo", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id }, options);
  }

  /** `GET /rest?method=flickr.photos.getSizes` - sizes of a photo. */
  getPhotoSizesByID(params: PhotoSizesParams, options: RequestOptions = {}): Promise<PhotoSizesResponse> {
    return this.send<PhotoSizesResponse>("GET", "/rest?method=flickr.photos.getSizes", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id }, options);
  }

  /** `GET /rest?method=flickr.photos.licenses.getInfo` - available photo licenses. */
  getLicenseByID(params: PhotoLicensesParams = {}, options: RequestOptions = {}): Promise<LicenseResponse> {
    return this.send<LicenseResponse>("GET", "/rest?method=flickr.photos.licenses.getInfo", { api_key: params.api_key ?? this.apiKey }, options);
  }

  /** `GET /rest?method=flickr.photos.search` - photos matching some criteria. */
  getMediaBySearch(params: PhotoSearchParams = {}, options: RequestOptions = {}): Promise<PhotoPageResponse> {
    const query: Record<string, QueryValue> = { api_key: params.api_key ?? this.apiKey };
    for (const [key, value] of Object.entries(params)) {
      if (key !== "api_key") {
        query[key] = value as QueryValue;
      }
    }
    return this.send<PhotoPageResponse>("GET", "/rest?method=flickr.photos.search", query, options);
  }

  /** `GET /rest?method=flickr.photosets.getContext` - next/previous photos in a set. */
  getAlbumContextByID(params: AlbumContextParams, options: RequestOptions = {}): Promise<ContextResponse> {
    return this.send<ContextResponse>("GET", "/rest?method=flickr.photosets.getContext", { api_key: params.api_key ?? this.apiKey, photo_id: params.photo_id, photoset_id: params.photoset_id }, options);
  }

  /** `GET /rest?method=flickr.photosets.getList` - albums of a user. */
  getAlbumsByPersonID(params: AlbumListParams, options: RequestOptions = {}): Promise<AlbumPageResponse> {
    return this.send<AlbumPageResponse>("GET", "/rest?method=flickr.photosets.getList", { api_key: params.api_key ?? this.apiKey, user_id: params.user_id, page: params.page, per_page: params.per_page }, options);
  }

  /** `GET /rest?method=flickr.photosets.getPhotos` - photos of an album. */
  getAlbumByID(params: AlbumPhotosParams, options: RequestOptions = {}): Promise<AlbumPhotosResponse> {
    return this.send<AlbumPhotosResponse>("GET", "/rest?method=flickr.photosets.getPhotos", { api_key: params.api_key ?? this.apiKey, photoset_id: params.photoset_id }, options);
  }

  /** `GET /rest?method=flickr.test.echo` - echoes the input parameters back. */
  echo(params: EchoParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.send<EchoResponse>("GET", "/rest?method=flickr.test.echo", { api_key: params.api_key ?? this.apiKey, echo: params.echo }, options);
  }

  /** `POST /upload` - uploads a new photo to Flickr (multipart/form-data). */
  uploadPhoto(params: UploadPhotoParams, options: RequestOptions = {}): Promise<UploadResponse> {
    const form = new FormData();
    form.append("api_key", params.api_key ?? this.apiKey ?? "");
    form.append("photo", params.photo, params.file_name ?? "photo.bin");
    const values: readonly (readonly [string, string | undefined])[] = UPLOAD_FIELDS.map(([key]) => [
      key,
      params[key as keyof UploadPhotoParams] as string | undefined,
    ]);
    for (const [key, value] of values) {
      if (value !== undefined) {
        form.append(key, value);
      }
    }
    return this.send<UploadResponse>("POST", "/upload", {}, options, form);
  }
}

/** Convenience factory mirroring `new FlickrClient(options)`. */
export function createClient(options: ClientOptions = {}): FlickrClient {
  return new FlickrClient(options);
}

export type {
  ClientOptions,
  EndpointSpec,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/types";
export type { FetchLike } from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/transport";
