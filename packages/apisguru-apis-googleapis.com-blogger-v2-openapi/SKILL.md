---
name: apisguru-apis-googleapis-com-blogger-v2-openapi
description: Call the Blogger API API (version v2, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-blogger-v2-openapi. Use when a task mentions Blogger API or operations such as blogger.blogs.get, blogger.pages.list, blogger.pages.get.
---

# Blogger API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Blogger API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-blogger-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-blogger-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://blogger.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `blogger.blogs.get` — `GET /v2/blogs/{blogId}`: Gets a blog by id.
- `blogger.pages.list` — `GET /v2/blogs/{blogId}/pages`: Lists pages.
- `blogger.pages.get` — `GET /v2/blogs/{blogId}/pages/{pageId}`: Gets a page by blog id and page id.
- `blogger.posts.list` — `GET /v2/blogs/{blogId}/posts`: Lists posts.
- `blogger.posts.get` — `GET /v2/blogs/{blogId}/posts/{postId}`: Gets a post by blog id and post id
- `blogger.comments.list` — `GET /v2/blogs/{blogId}/posts/{postId}/comments`: Lists comments.
- `blogger.comments.get` — `GET /v2/blogs/{blogId}/posts/{postId}/comments/{commentId}`: Gets a comment by blog id, post id and comment id.
- `blogger.users.get` — `GET /v2/users/{userId}`: Gets a user by user id.
- `blogger.blogs.list` — `GET /v2/users/{userId}/blogs`: Lists blogs by user id, possibly filtered.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-blogger-v2-openapi/`.
