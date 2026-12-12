/** Query parameters of the post and comment operations. */
import type { CommentStatus, OrderBy, PostStatus, SortOption, ViewType } from "./enums";
import type { CommonParams } from "./params";

/** Parameters of `GET /v3/blogs/{blogId}/posts`. */
export interface PostsListParams extends CommonParams {
  blogId: string;
  endDate?: string;
  fetchBodies?: boolean;
  fetchImages?: boolean;
  labels?: string;
  maxResults?: number;
  orderBy?: OrderBy;
  pageToken?: string;
  sortOption?: SortOption;
  startDate?: string;
  status?: PostStatus[];
  view?: ViewType;
}

/** Parameters of `POST /v3/blogs/{blogId}/posts`. */
export interface PostsInsertParams extends CommonParams {
  blogId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  isDraft?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/bypath`. */
export interface PostsGetByPathParams extends CommonParams {
  blogId: string;
  path: string;
  maxComments?: number;
  view?: ViewType;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/search`. */
export interface PostsSearchParams extends CommonParams {
  blogId: string;
  q: string;
  fetchBodies?: boolean;
  orderBy?: OrderBy;
}

/** Parameters of `DELETE /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsDeleteParams extends CommonParams {
  blogId: string;
  postId: string;
  useTrash?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsGetParams extends CommonParams {
  blogId: string;
  postId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  maxComments?: number;
  view?: ViewType;
}

/** Parameters of `PATCH /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsPatchParams extends CommonParams {
  blogId: string;
  postId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  maxComments?: number;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `PUT /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsUpdateParams extends CommonParams {
  blogId: string;
  postId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  maxComments?: number;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/{postId}/comments`. */
export interface CommentsListParams extends CommonParams {
  blogId: string;
  postId: string;
  endDate?: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  startDate?: string;
  status?: CommentStatus;
  view?: ViewType;
}

/** Parameters of `DELETE /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}`. */
export interface CommentsDeleteParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}`. */
export interface CommentsGetParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
  view?: ViewType;
}

/** Parameters of `POST .../comments/{commentId}/approve`. */
export interface CommentsApproveParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `POST .../comments/{commentId}/removecontent`. */
export interface CommentsRemoveContentParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `POST .../comments/{commentId}/spam`. */
export interface CommentsMarkAsSpamParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `POST /v3/blogs/{blogId}/posts/{postId}/publish`. */
export interface PostsPublishParams extends CommonParams {
  blogId: string;
  postId: string;
  publishDate?: string;
}

/** Parameters of `POST /v3/blogs/{blogId}/posts/{postId}/revert`. */
export interface PostsRevertParams extends CommonParams {
  blogId: string;
  postId: string;
}
