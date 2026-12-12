/**
 * Typed method surface of the Blogger SDK: one method per OpenAPI operation,
 * generated from the route table so the client class stays table-driven.
 */
import type {
  Blog,
  BlogList,
  BlogUserInfo,
  Comment,
  CommentList,
  Page,
  PageList,
  Pageviews,
  Post,
  PostList,
  PostUserInfo,
  PostUserInfosList,
  User,
} from "./models";
import type {
  BlogsGetByUrlParams,
  BlogsGetParams,
  CommentsListByBlogParams,
  PageViewsGetParams,
  PagesDeleteParams,
  PagesGetParams,
  PagesInsertParams,
  PagesListParams,
  PagesPatchParams,
  PagesPublishParams,
  PagesRevertParams,
  PagesUpdateParams,
} from "./params";
import type {
  CommentsApproveParams,
  CommentsDeleteParams,
  CommentsGetParams,
  CommentsListParams,
  CommentsMarkAsSpamParams,
  CommentsRemoveContentParams,
  PostsDeleteParams,
  PostsGetByPathParams,
  PostsGetParams,
  PostsInsertParams,
  PostsListParams,
  PostsPatchParams,
  PostsPublishParams,
  PostsRevertParams,
  PostsSearchParams,
  PostsUpdateParams,
} from "./params-posts";
import type {
  BlogUserInfosGetParams,
  BlogsListByUserParams,
  PostUserInfosGetParams,
  PostUserInfosListParams,
  UsersGetParams,
} from "./params-users";
import type { RequestOptions } from "./helpers";

/** Every operation of the Blogger API as a typed method. */
export interface BloggerSdk {
  /** `GET /v3/blogs/byurl` - gets a blog by url. */
  blogsGetByUrl(params: BlogsGetByUrlParams, options?: RequestOptions): Promise<Blog>;
  /** `GET /v3/blogs/{blogId}` - gets a blog by id. */
  blogsGet(params: BlogsGetParams, options?: RequestOptions): Promise<Blog>;
  /** `GET /v3/blogs/{blogId}/comments` - lists comments by blog. */
  commentsListByBlog(
    params: CommentsListByBlogParams,
    options?: RequestOptions
  ): Promise<CommentList>;
  /** `GET /v3/blogs/{blogId}/pages` - lists pages. */
  pagesList(params: PagesListParams, options?: RequestOptions): Promise<PageList>;
  /** `POST /v3/blogs/{blogId}/pages` - inserts a page. */
  pagesInsert(params: PagesInsertParams, body: Page, options?: RequestOptions): Promise<Page>;
  /** `DELETE /v3/blogs/{blogId}/pages/{pageId}` - deletes a page. */
  pagesDelete(params: PagesDeleteParams, options?: RequestOptions): Promise<void>;
  /** `GET /v3/blogs/{blogId}/pages/{pageId}` - gets a page. */
  pagesGet(params: PagesGetParams, options?: RequestOptions): Promise<Page>;
  /** `PATCH /v3/blogs/{blogId}/pages/{pageId}` - patches a page. */
  pagesPatch(params: PagesPatchParams, body: Page, options?: RequestOptions): Promise<Page>;
  /** `PUT /v3/blogs/{blogId}/pages/{pageId}` - updates a page. */
  pagesUpdate(params: PagesUpdateParams, body: Page, options?: RequestOptions): Promise<Page>;
  /** `POST /v3/blogs/{blogId}/pages/{pageId}/publish` - publishes a page. */
  pagesPublish(params: PagesPublishParams, options?: RequestOptions): Promise<Page>;
  /** `POST /v3/blogs/{blogId}/pages/{pageId}/revert` - reverts a page to draft. */
  pagesRevert(params: PagesRevertParams, options?: RequestOptions): Promise<Page>;
  /** `GET /v3/blogs/{blogId}/pageviews` - gets page views by blog id. */
  pageViewsGet(params: PageViewsGetParams, options?: RequestOptions): Promise<Pageviews>;
  /** `GET /v3/blogs/{blogId}/posts` - lists posts. */
  postsList(params: PostsListParams, options?: RequestOptions): Promise<PostList>;
  /** `POST /v3/blogs/{blogId}/posts` - inserts a post. */
  postsInsert(params: PostsInsertParams, body: Post, options?: RequestOptions): Promise<Post>;
  /** `GET /v3/blogs/{blogId}/posts/bypath` - gets a post by path. */
  postsGetByPath(params: PostsGetByPathParams, options?: RequestOptions): Promise<Post>;
  /** `GET /v3/blogs/{blogId}/posts/search` - searches posts. */
  postsSearch(params: PostsSearchParams, options?: RequestOptions): Promise<PostList>;
  /** `DELETE /v3/blogs/{blogId}/posts/{postId}` - deletes a post. */
  postsDelete(params: PostsDeleteParams, options?: RequestOptions): Promise<void>;
  /** `GET /v3/blogs/{blogId}/posts/{postId}` - gets a post. */
  postsGet(params: PostsGetParams, options?: RequestOptions): Promise<Post>;
  /** `PATCH /v3/blogs/{blogId}/posts/{postId}` - patches a post. */
  postsPatch(params: PostsPatchParams, body: Post, options?: RequestOptions): Promise<Post>;
  /** `PUT /v3/blogs/{blogId}/posts/{postId}` - updates a post. */
  postsUpdate(params: PostsUpdateParams, body: Post, options?: RequestOptions): Promise<Post>;
  /** `GET /v3/blogs/{blogId}/posts/{postId}/comments` - lists comments. */
  commentsList(params: CommentsListParams, options?: RequestOptions): Promise<CommentList>;
  /** `DELETE /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}` - deletes a comment. */
  commentsDelete(params: CommentsDeleteParams, options?: RequestOptions): Promise<void>;
  /** `GET /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}` - gets a comment. */
  commentsGet(params: CommentsGetParams, options?: RequestOptions): Promise<Comment>;
  /** `POST .../comments/{commentId}/approve` - marks a comment as not spam. */
  commentsApprove(params: CommentsApproveParams, options?: RequestOptions): Promise<Comment>;
  /** `POST .../comments/{commentId}/removecontent` - removes the content of a comment. */
  commentsRemoveContent(
    params: CommentsRemoveContentParams,
    options?: RequestOptions
  ): Promise<Comment>;
  /** `POST .../comments/{commentId}/spam` - marks a comment as spam. */
  commentsMarkAsSpam(params: CommentsMarkAsSpamParams, options?: RequestOptions): Promise<Comment>;
  /** `POST /v3/blogs/{blogId}/posts/{postId}/publish` - publishes a post. */
  postsPublish(params: PostsPublishParams, options?: RequestOptions): Promise<Post>;
  /** `POST /v3/blogs/{blogId}/posts/{postId}/revert` - reverts a post to draft. */
  postsRevert(params: PostsRevertParams, options?: RequestOptions): Promise<Post>;
  /** `GET /v3/users/{userId}` - gets one user. */
  usersGet(params: UsersGetParams, options?: RequestOptions): Promise<User>;
  /** `GET /v3/users/{userId}/blogs` - lists blogs by user. */
  blogsListByUser(params: BlogsListByUserParams, options?: RequestOptions): Promise<BlogList>;
  /** `GET /v3/users/{userId}/blogs/{blogId}` - gets one blog and user info pair. */
  blogUserInfosGet(
    params: BlogUserInfosGetParams,
    options?: RequestOptions
  ): Promise<BlogUserInfo>;
  /** `GET /v3/users/{userId}/blogs/{blogId}/posts` - lists post and user info pairs. */
  postUserInfosList(
    params: PostUserInfosListParams,
    options?: RequestOptions
  ): Promise<PostUserInfosList>;
  /** `GET /v3/users/{userId}/blogs/{blogId}/posts/{postId}` - gets one post and user info pair. */
  postUserInfosGet(
    params: PostUserInfosGetParams,
    options?: RequestOptions
  ): Promise<PostUserInfo>;
}
