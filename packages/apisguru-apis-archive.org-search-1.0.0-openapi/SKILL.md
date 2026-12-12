---
name: apisguru-apis-archive-org-search-1-0-0-openapi
description: Call the Search Services API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-archive.org-search-1.0.0-openapi. Use when a task mentions Search Services or operations such as GET /search/v1/fields, GET /search/v1/organic, GET /search/v1/scrape.
---

# Search Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Search Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-archive.org-search-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-archive.org-search-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.archive.org`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GET /search/v1/fields`: Fields that can be requested
- `GET /search/v1/organic`: Return relevance-based results from search queries
- `GET /search/v1/scrape`: Scrape search results from Internet Archive, allowing a scrolling cursor

## Verify

Run `bun test` inside `packages/apisguru-apis-archive.org-search-1.0.0-openapi/`.
