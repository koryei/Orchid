---
name: apisguru-apis-medium-com-1-0-openapi
description: Call the Medium API API (version 1.0, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-medium.com-1.0-openapi. Use when a task mentions Medium API or operations such as GET /, GET /article/{articleid}, GET /article/{articleid}/content.
---

# Medium API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Medium API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-medium.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-medium.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://medium2.p.rapidapi.com`.
4. Authentication: API key (`ApiHost`), API key (`ApiKey`).

## Operations (25 of 32 shown)

- `GET /`: Get Welcome
- `GET /article/{article_id}`: Get Article Info
- `GET /article/{article_id}/content`: Get Article's Content
- `GET /article/{article_id}/fans`: Get Article Fans
- `GET /article/{article_id}/markdown`: Get Article's Markdown
- `GET /article/{article_id}/related`: Get Related Articles
- `GET /article/{article_id}/responses`: Get Article Responses
- `GET /latestposts/{topic_slug}`: Get Latest Posts
- `GET /list/{list_id}`: Get List Info
- `GET /list/{list_id}/articles`: Get List Articles
- `GET /list/{list_id}/responses`: Get List Responses
- `GET /publication/id_for/{publication_slug}`: Get Publication ID
- `GET /publication/{publication_id}`: Get Publication Info
- `GET /publication/{publication_id}/articles`: Get Publication Articles
- `GET /publication/{publication_id}/newsletter`: Get Publication Newsletter
- `GET /related_tags/{tag}`: Get Related Tags
- `GET /search/articles?query={query}`: Search Articles
- `GET /search/lists?query={query}`: Search Lists
- `GET /search/publications?query={query}`: Search Publications
- `GET /search/tags?query={query}`: Search Tags
- `GET /search/users?query={query}`: Search Users
- `GET /top_writer/{topic_slug}`: Get Top Writers
- `GET /topfeeds/{tag}/{mode}`: Get Topfeeds
- `GET /user/id_for/{username}`: Get User ID
- `GET /user/{user_id}`: Get User Info

## Verify

Run `bun test` inside `packages/apisguru-apis-medium.com-1.0-openapi/`.
