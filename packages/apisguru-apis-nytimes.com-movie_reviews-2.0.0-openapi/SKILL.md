---
name: apisguru-apis-nytimes-com-movie-reviews-2-0-0-openapi
description: Call the Movie Reviews API API (version 2.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nytimes.com-moviereviews-2.0.0-openapi. Use when a task mentions Movie Reviews API or operations such as GET /critics/{resource-type}.json, GET /reviews/search.json, GET /reviews/{resource-type}.json.
---

# Movie Reviews API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Movie Reviews API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nytimes.com-movie_reviews-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nytimes.com-movie_reviews-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.nytimes.com/svc/movies/v2`.
4. Authentication: API key (`apikey`).

## Operations (3)

- `GET /critics/{resource-type}.json`
- `GET /reviews/search.json`
- `GET /reviews/{resource-type}.json`

## Verify

Run `bun test` inside `packages/apisguru-apis-nytimes.com-movie_reviews-2.0.0-openapi/`.
