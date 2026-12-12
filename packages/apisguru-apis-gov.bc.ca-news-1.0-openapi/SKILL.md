---
name: apisguru-apis-gov-bc-ca-news-1-0-openapi
description: Call the BC Gov News API Service 1.0 API (version 1.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-news-1.0-openapi. Use when a task mentions BC Gov News API Service 1.0 or operations such as FacebookPostsGetByUri, HomeGet, MinistriesGetAll.
---

# BC Gov News API Service 1.0

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BC Gov News API Service 1.0 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-news-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-news-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://news.api.gov.bc.ca/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 27 shown)

- `FacebookPostsGetByUri` — `GET /api/FacebookPosts/ByUri`: Get a Facebook post based on a Uri
- `HomeGet` — `GET /api/Home`: Returns the top level content for the home page
- `MinistriesGetAll` — `GET /api/Ministries`: Get all ministries
- `MinistriesGetOne` — `GET /api/Ministries/{key}`: Get the Ministry associated with the ministry key
- `MinistriesGetMinister` — `GET /api/Ministries/{key}/Minister`: Get the Minister associated with the ministry key
- `NewslettersGetAll` — `GET /api/Newsletters`: Get all newsletters
- `NewslettersGetImage` — `GET /api/Newsletters/Images/{guid}`: Get the image object reference by of a Newsletter Edition associated with the image guid
- `NewslettersGetOne` — `GET /api/Newsletters/{newsletterKey}`: Get a specific newsletter
- `NewslettersGetEdition` — `GET /api/Newsletters/{newsletterKey}/Editions/{editionKey}`: Returns a specific edition of a newsletter
- `NewslettersGetArticle` — `GET /api/Newsletters/{newsletterKey}/Editions/{editionKey}/Articles/{articleKey}`: Get an article belonging to a Newsletter edition
- `PostsGet` — `GET /api/Posts`: Get the posts associated with the keys in the list passed in.
- `PostsGetAllKeys` — `GET /api/Posts/Keys/{indexKind}/{indexKey}`: Get all keys for the specified index (newsroom or category)
- `PostsGetKeyFromReference` — `GET /api/Posts/Keys/{reference}`: Get the post key associated with the reference.
- `PostsGetLatest` — `GET /api/Posts/Latest/{indexKind}/{indexKey}`: Get the latest posts of postKind for the specified index (default or category)
- `PostsGetLatestMediaUri` — `GET /api/Posts/LatestMediaUri/{mediaType}`: Gets the latest Social Media post for the social media type passed in.
- `PostsGetOne` — `GET /api/Posts/{key}`: Get the post associated with the key
- `ResourceLinksGetAll` — `GET /api/ResourceLinks`: Get all resource links
- `SectorsGetAll` — `GET /api/Sectors`: Get all Sectors
- `SectorsGetOne` — `GET /api/Sectors/{key}`: Get the sector associated with the key
- `ServicesGetAll` — `GET /api/Services`: Get all Services
- `ServicesGetOne` — `GET /api/Services/{key}`: Get the service associated with the passed key
- `SlidesGetAll` — `GET /api/Slides`: Get all Slides
- `SlidesGetOne` — `GET /api/Slides/{id}`: Get the slide associated to the id
- `TagsGetAll` — `GET /api/Tags`: Get all Tags
- `TagsGetOne` — `GET /api/Tags/{key}`: Get the Tag associated with the key

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-news-1.0-openapi/`.
