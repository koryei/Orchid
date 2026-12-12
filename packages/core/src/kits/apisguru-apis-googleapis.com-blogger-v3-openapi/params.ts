/** Query parameters of the Blogger API v3. */
import type {
  AltFormat,
  CommentStatus,
  PageStatus,
  PageViewRange,
  ViewType,
  Xgafv,
} from "./enums";

/** Query parameters shared by every Blogger operation. */
export interface CommonParams {
  /** V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Parameters of `GET /v3/blogs/byurl`. */
export interface BlogsGetByUrlParams extends CommonParams {
  url: string;
  view?: ViewType;
}

/** Parameters of `GET /v3/blogs/{blogId}`. */
export interface BlogsGetParams extends CommonParams {
  blogId: string;
  maxPosts?: number;
  view?: ViewType;
}

/** Parameters of `GET /v3/blogs/{blogId}/comments`. */
export interface CommentsListByBlogParams extends CommonParams {
  blogId: string;
  endDate?: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  startDate?: string;
  status?: CommentStatus[];
}

/** Parameters of `GET /v3/blogs/{blogId}/pages`. */
export interface PagesListParams extends CommonParams {
  blogId: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  status?: PageStatus[];
  view?: ViewType;
}

/** Parameters of `POST /v3/blogs/{blogId}/pages`. */
export interface PagesInsertParams extends CommonParams {
  blogId: string;
  isDraft?: boolean;
}

/** Parameters of `DELETE /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesDeleteParams extends CommonParams {
  blogId: string;
  pageId: string;
  useTrash?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesGetParams extends CommonParams {
  blogId: string;
  pageId: string;
  view?: ViewType;
}

/** Parameters of `PATCH /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesPatchParams extends CommonParams {
  blogId: string;
  pageId: string;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `PUT /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesUpdateParams extends CommonParams {
  blogId: string;
  pageId: string;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `POST /v3/blogs/{blogId}/pages/{pageId}/publish`. */
export interface PagesPublishParams extends CommonParams {
  blogId: string;
  pageId: string;
}

/** Parameters of `POST /v3/blogs/{blogId}/pages/{pageId}/revert`. */
export interface PagesRevertParams extends CommonParams {
  blogId: string;
  pageId: string;
}

/** Parameters of `GET /v3/blogs/{blogId}/pageviews`. */
export interface PageViewsGetParams extends CommonParams {
  blogId: string;
  range?: PageViewRange[];
}
