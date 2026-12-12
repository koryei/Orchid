---
name: apisguru-apis-nytimes-com-article-search-1-0-0-openapi
description: Call the Article Search API API (version 1.0.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nytimes.com-articlesearch-1.0.0-openapi. Use when a task mentions Article Search API or operations such as GET /articlesearch.json.
---

# Article Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Article Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nytimes.com-article_search-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nytimes.com-article_search-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.nytimes.com/svc/search/v2`.
4. Authentication: API key (`apikey`).

## Operations (1)

- `GET /articlesearch.json`: Article Search

## Verify

Run `bun test` inside `packages/apisguru-apis-nytimes.com-article_search-1.0.0-openapi/`.
