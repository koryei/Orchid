---
name: apisguru-apis-googleapis-com-blogger-v3-openapi
description: Call the Blogger API API (version v3, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-blogger-v3-openapi. Use when a task mentions Blogger API or operations such as blogger.blogs.getByUrl, blogger.blogs.get, blogger.comments.listByBlog.
---

# Blogger API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Blogger API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-blogger-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-blogger-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://blogger.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 33 shown)

- `blogger.blogs.getByUrl` — `GET /v3/blogs/byurl`: Gets a blog by url.
- `blogger.blogs.get` — `GET /v3/blogs/{blogId}`: Gets a blog by id.
- `blogger.comments.listByBlog` — `GET /v3/blogs/{blogId}/comments`: Lists comments by blog.
- `blogger.pages.list` — `GET /v3/blogs/{blogId}/pages`: Lists pages.
- `blogger.pages.insert` — `POST /v3/blogs/{blogId}/pages`: Inserts a page.
- `blogger.pages.get` — `GET /v3/blogs/{blogId}/pages/{pageId}`: Gets a page by blog id and page id.
- `blogger.pages.update` — `PUT /v3/blogs/{blogId}/pages/{pageId}`: Updates a page by blog id and page id.
- `blogger.pages.delete` — `DELETE /v3/blogs/{blogId}/pages/{pageId}`: Deletes a page by blog id and page id.
- `blogger.pages.patch` — `PATCH /v3/blogs/{blogId}/pages/{pageId}`: Patches a page.
- `blogger.pages.publish` — `POST /v3/blogs/{blogId}/pages/{pageId}/publish`: Publishes a page.
- `blogger.pages.revert` — `POST /v3/blogs/{blogId}/pages/{pageId}/revert`: Reverts a published or scheduled page to draft state.
- `blogger.pageViews.get` — `GET /v3/blogs/{blogId}/pageviews`: Gets page views by blog id.
- `blogger.posts.list` — `GET /v3/blogs/{blogId}/posts`: Lists posts.
- `blogger.posts.insert` — `POST /v3/blogs/{blogId}/posts`: Inserts a post.
- `blogger.posts.getByPath` — `GET /v3/blogs/{blogId}/posts/bypath`: Gets a post by path.
- `blogger.posts.search` — `GET /v3/blogs/{blogId}/posts/search`: Searches for posts matching given query terms in the specified blog.
- `blogger.posts.get` — `GET /v3/blogs/{blogId}/posts/{postId}`: Gets a post by blog id and post id
- `blogger.posts.update` — `PUT /v3/blogs/{blogId}/posts/{postId}`: Updates a post by blog id and post id.
- `blogger.posts.delete` — `DELETE /v3/blogs/{blogId}/posts/{postId}`: Deletes a post by blog id and post id.
- `blogger.posts.patch` — `PATCH /v3/blogs/{blogId}/posts/{postId}`: Patches a post.
- `blogger.comments.list` — `GET /v3/blogs/{blogId}/posts/{postId}/comments`: Lists comments.
- `blogger.comments.get` — `GET /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}`: Gets a comment by id.
- `blogger.comments.delete` — `DELETE /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}`: Deletes a comment by blog id, post id and comment id.
- `blogger.comments.approve` — `POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve`: Marks a comment as not spam by blog id, post id and comment id.
- `blogger.comments.removeContent` — `POST /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent`: Removes the content of a comment by blog id, post id and comment id.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-blogger-v3-openapi/`.
