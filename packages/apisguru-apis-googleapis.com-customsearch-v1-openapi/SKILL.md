---
name: apisguru-apis-googleapis-com-customsearch-v1-openapi
description: Call the Custom Search API API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-customsearch-v1-openapi. Use when a task mentions Custom Search API or operations such as search.cse.list, search.cse.siterestrict.list.
---

# Custom Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Custom Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-customsearch-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-customsearch-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://customsearch.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `search.cse.list` — `GET /customsearch/v1`: Returns metadata about the search performed, metadata about the engine used for the search, and…
- `search.cse.siterestrict.list` — `GET /customsearch/v1/siterestrict`: Returns metadata about the search performed, metadata about the engine used for the search, and…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-customsearch-v1-openapi/`.
