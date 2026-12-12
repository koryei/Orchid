/** Query parameters of the user-centric operations. */
import type { BlogStatus, OrderBy, PostStatus, ViewType } from "./enums";
import type { CommonParams } from "./params";

/** Parameters of `GET /v3/users/{userId}`. */
export interface UsersGetParams extends CommonParams {
  userId: string;
}

/** Parameters of `GET /v3/users/{userId}/blogs`. */
export interface BlogsListByUserParams extends CommonParams {
  userId: string;
  fetchUserInfo?: boolean;
  role?: ViewType[];
  status?: BlogStatus[];
  view?: ViewType;
}

/** Parameters of `GET /v3/users/{userId}/blogs/{blogId}`. */
export interface BlogUserInfosGetParams extends CommonParams {
  userId: string;
  blogId: string;
  maxPosts?: number;
}

/** Parameters of `GET /v3/users/{userId}/blogs/{blogId}/posts`. */
export interface PostUserInfosListParams extends CommonParams {
  userId: string;
  blogId: string;
  endDate?: string;
  fetchBodies?: boolean;
  labels?: string;
  maxResults?: number;
  orderBy?: OrderBy;
  pageToken?: string;
  startDate?: string;
  status?: PostStatus[];
  view?: ViewType;
}

/** Parameters of `GET /v3/users/{userId}/blogs/{blogId}/posts/{postId}`. */
export interface PostUserInfosGetParams extends CommonParams {
  userId: string;
  blogId: string;
  postId: string;
  maxComments?: number;
}
