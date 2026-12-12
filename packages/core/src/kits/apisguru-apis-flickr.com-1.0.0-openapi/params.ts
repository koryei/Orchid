/** Parameter types of the Flickr SDK operations. */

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
