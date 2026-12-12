---
name: apisguru-apis-dev-to-1-0-0-openapi
description: Call the Forem API V1 API (version 1.0.0, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dev.to-1.0.0-openapi. Use when a task mentions Forem API V1 or operations such as postAdminUsersCreate, getArticles, createArticle.
---

# Forem API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Forem API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dev.to-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-dev.to-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dev.to/api`.
4. Authentication: API key (`api-key`).

## Operations (25 of 40 shown)

- `postAdminUsersCreate` — `POST /api/admin/users`: Invite a User
- `getArticles` — `GET /api/articles`: Published articles
- `createArticle` — `POST /api/articles`: Publish article
- `getLatestArticles` — `GET /api/articles/latest`: Published articles sorted by published date
- `getUserArticles` — `GET /api/articles/me`: User's articles
- `getUserAllArticles` — `GET /api/articles/me/all`: User's all articles
- `getUserPublishedArticles` — `GET /api/articles/me/published`: User's published articles
- `getUserUnpublishedArticles` — `GET /api/articles/me/unpublished`: User's unpublished articles
- `getArticleById` — `GET /api/articles/{id}`: Published article by id
- `updateArticle` — `PUT /api/articles/{id}`: Update an article by id
- `unpublishArticle` — `PUT /api/articles/{id}/unpublish`: Unpublish an article
- `getArticleByPath` — `GET /api/articles/{username}/{slug}`: Published article by path
- `getCommentsByArticleId` — `GET /api/comments`: Comments
- `getCommentById` — `GET /api/comments/{id}`: Comment by id
- `GET /api/display_ads`: display ads
- `POST /api/display_ads`: display ads
- `GET /api/display_ads/{id}`: display ad
- `PUT /api/display_ads/{id}`: display ads
- `PUT /api/display_ads/{id}/unpublish`: unpublish
- `getFollowers` — `GET /api/followers/users`: Followers
- `getFollowedTags` — `GET /api/follows/tags`: Followed Tags
- `getOrganization` — `GET /api/organizations/{username}`: An organization
- `getOrgArticles` — `GET /api/organizations/{username}/articles`: Organization's Articles
- `getOrgUsers` — `GET /api/organizations/{username}/users`: Organization's users
- `GET /api/pages`: show details for all pages

## Verify

Run `bun test` inside `packages/apisguru-apis-dev.to-1.0.0-openapi/`.
