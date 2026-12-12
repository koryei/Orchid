/** Compact route table of the Blogger API v3: 100% of the OpenAPI operations. */
import type { EndpointSpec } from "./helpers";

/** One table-driven route. */
export type Route = readonly [
  method: string,
  path: string,
  operationId: string,
  name: string,
  body?: 1
];

/** Every operation of the OpenAPI document, in document order. */
export const ROUTES: readonly Route[] = [
  ["GET", "/v3/blogs/byurl", "blogger.blogs.getByUrl", "blogsGetByUrl"],
  ["GET", "/v3/blogs/{blogId}", "blogger.blogs.get", "blogsGet"],
  ["GET", "/v3/blogs/{blogId}/comments", "blogger.comments.listByBlog", "commentsListByBlog"],
  ["GET", "/v3/blogs/{blogId}/pages", "blogger.pages.list", "pagesList"],
  ["POST", "/v3/blogs/{blogId}/pages", "blogger.pages.insert", "pagesInsert", 1],
  ["DELETE", "/v3/blogs/{blogId}/pages/{pageId}", "blogger.pages.delete", "pagesDelete"],
  ["GET", "/v3/blogs/{blogId}/pages/{pageId}", "blogger.pages.get", "pagesGet"],
  ["PATCH", "/v3/blogs/{blogId}/pages/{pageId}", "blogger.pages.patch", "pagesPatch", 1],
  ["PUT", "/v3/blogs/{blogId}/pages/{pageId}", "blogger.pages.update", "pagesUpdate", 1],
  ["POST", "/v3/blogs/{blogId}/pages/{pageId}/publish", "blogger.pages.publish", "pagesPublish"],
  ["POST", "/v3/blogs/{blogId}/pages/{pageId}/revert", "blogger.pages.revert", "pagesRevert"],
  ["GET", "/v3/blogs/{blogId}/pageviews", "blogger.pageViews.get", "pageViewsGet"],
  ["GET", "/v3/blogs/{blogId}/posts", "blogger.posts.list", "postsList"],
  ["POST", "/v3/blogs/{blogId}/posts", "blogger.posts.insert", "postsInsert", 1],
  ["GET", "/v3/blogs/{blogId}/posts/bypath", "blogger.posts.getByPath", "postsGetByPath"],
  ["GET", "/v3/blogs/{blogId}/posts/search", "blogger.posts.search", "postsSearch"],
  ["DELETE", "/v3/blogs/{blogId}/posts/{postId}", "blogger.posts.delete", "postsDelete"],
  ["GET", "/v3/blogs/{blogId}/posts/{postId}", "blogger.posts.get", "postsGet"],
  ["PATCH", "/v3/blogs/{blogId}/posts/{postId}", "blogger.posts.patch", "postsPatch", 1],
  ["PUT", "/v3/blogs/{blogId}/posts/{postId}", "blogger.posts.update", "postsUpdate", 1],
  ["GET", "/v3/blogs/{blogId}/posts/{postId}/comments", "blogger.comments.list", "commentsList"],
  [
    "DELETE",
    "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
    "blogger.comments.delete",
    "commentsDelete",
  ],
  [
    "GET",
    "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
    "blogger.comments.get",
    "commentsGet",
  ],
  [
    "POST",
    "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve",
    "blogger.comments.approve",
    "commentsApprove",
  ],
  [
    "POST",
    "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent",
    "blogger.comments.removeContent",
    "commentsRemoveContent",
  ],
  [
    "POST",
    "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam",
    "blogger.comments.markAsSpam",
    "commentsMarkAsSpam",
  ],
  ["POST", "/v3/blogs/{blogId}/posts/{postId}/publish", "blogger.posts.publish", "postsPublish"],
  ["POST", "/v3/blogs/{blogId}/posts/{postId}/revert", "blogger.posts.revert", "postsRevert"],
  ["GET", "/v3/users/{userId}", "blogger.users.get", "usersGet"],
  ["GET", "/v3/users/{userId}/blogs", "blogger.blogs.listByUser", "blogsListByUser"],
  ["GET", "/v3/users/{userId}/blogs/{blogId}", "blogger.blogUserInfos.get", "blogUserInfosGet"],
  [
    "GET",
    "/v3/users/{userId}/blogs/{blogId}/posts",
    "blogger.postUserInfos.list",
    "postUserInfosList",
  ],
  [
    "GET",
    "/v3/users/{userId}/blogs/{blogId}/posts/{postId}",
    "blogger.postUserInfos.get",
    "postUserInfosGet",
  ],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
