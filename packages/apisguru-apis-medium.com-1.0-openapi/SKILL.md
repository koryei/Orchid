---
name: apisguru-apis-medium-com-1-0-openapi
description: Call the Medium API API (version 1.0, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-medium.com-1.0-openapi. Use when a task mentions Medium API or operations such as GET /, GET /article/{articleid}, GET /article/{articleid}/content.
---

# Medium API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Medium API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete triggers. Reach for this package when the task asks to:

- Look up an article by its Medium hash id, or read its text or markdown: `getArticleInfo`, `getArticleContent`, `getArticleMarkdown`.
- See who clapped on an article, or which articles are related to it: `getArticleFans`, `getRelatedArticles`.
- List the responses (comments) under an article or a list: `getArticleResponses`, `getListResponses`.
- Browse a topic: the 25 latest posts (`getLatestPosts`) or the top writers (`getTopWriters`).
- Browse a tag feed, trending or best of the week, month, year or all time: `getTopfeeds` with mode `hot`, `new`, `top_week`, `top_month`, `top_year` or `top_all_time`.
- Read a publication: its metadata, its latest articles, its newsletter, or the id behind a slug (`getPublicationId`, `getPublicationInfo`, `getPublicationArticles`, `getPublicationNewsletter`).
- Read a list: its metadata, its articles or its responses (`getListInfo`, `getListArticles`, `getListResponses`).
- Read a user: profile, articles, followers, following, interests, lists, publications, top articles (`getUserInfo`, `getUserArticles`, `getUserFollowers`, `getUserFollowing`, `getUserInterests`, `getUserLists`, `getUserPublications`, `getUserTopArticles`).
- Turn a username into a user id, or a publication slug into a publication id: `getUserId`, `getPublicationId`.
- Search for articles, lists, publications, tags or users by query: `searchArticles`, `searchLists`, `searchPublications`, `searchTags`, `searchUsers`.
- Find tags related to a tag: `getRelatedTags`.
- Call any of this from an AI assistant as MCP tools such as `get_article_info` or `search_users`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-medium.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `MediumClient` (or the `createClient` factory) has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-medium.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` wires them to a client.
3. Base URL: `https://mediumapi.com`.
4. Authentication: an API key in the `x-rapidapi-key` header and the host in the `x-rapidapi-host` header. Pass them as `apiKey` and `host` to the client.
5. Inputs: ids are Medium hash ids such as `f06086080568`. Topic, tag and publication slugs are lowercase and hyphen-separated, such as `artificial-intelligence`. Search queries must not be empty.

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
