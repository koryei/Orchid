---
name: apisguru-apis-zalando-com-v1-0-swagger
description: Call the Zalando Shop API (version v1.0, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-zalando.com-v1.0-swagger. Use when a task mentions Zalando Shop or operations such as GET /article-reviews, GET /article-reviews-summaries, GET /article-reviews-summaries/{articleModelId}.
---

# Zalando Shop

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Zalando Shop API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-zalando.com-v1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-zalando.com-v1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.zalando.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (20)

- `GET /article-reviews`: Get Article Reviews
- `GET /article-reviews-summaries`: Get Article Reviews Summaries
- `GET /article-reviews-summaries/{articleModelId}`: Get Article Reviews Summaries by articleModelId
- `GET /article-reviews/{reviewId}`: Get Article Reviews by reviewId
- `GET /articles`: Search for Articles
- `GET /articles/{articleId}`: Get Article by articleId
- `GET /articles/{articleId}/media`: Get Article media by articleId
- `GET /articles/{articleId}/reviews`: Get Article reviews by articleId
- `GET /articles/{articleId}/reviews-summary`: Get Article reviews summary by articleId
- `GET /articles/{articleId}/units`: Get Article units by articleId
- `GET /articles/{articleId}/units/{unitId}`: Get Article units by articleId snd unitId
- `GET /brands`: Shop Brands
- `GET /brands/{key}`: Get Single Brand by Key
- `GET /categories`: Shop Categories
- `GET /categories/{key}`: Get Single Category by Key
- `GET /domains`: Shop Domains
- `GET /facets`: Shop Facets
- `GET /filters`: Shop Filters
- `GET /filters/{filterName}`: Get Single Filter by filterName
- `GET /recommendations/{articleIds}`: Get Recommendations by articleId

## Verify

Run `bun test` inside `packages/apisguru-apis-zalando.com-v1.0-swagger/`.
