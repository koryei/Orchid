---
name: apisguru-apis-asuarez-dev-searchly-1-0-openapi
description: Call the SearchLy API v1 API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-asuarez.dev-searchly-1.0-openapi. Use when a task mentions SearchLy API v1 or operations such as src.searchly.api.v1.controllers.similarity.bycontent, src.searchly.api.v1.controllers.similarity.bysong, src.searchly.api.v1.controllers.song.search.
---

# SearchLy API v1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SearchLy API v1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-asuarez.dev-searchly-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-asuarez.dev-searchly-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://searchly.asuarez.dev/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `src.searchly.api.v1.controllers.similarity.bycontent` — `POST /similarity/by_content`: API endpoint to search similarity using content
- `src.searchly.api.v1.controllers.similarity.bysong` — `GET /similarity/by_song`: API endpoint to search similarity using a song identifier
- `src.searchly.api.v1.controllers.song.search` — `GET /song/search`: API endpoint to search songs from the database given a query

## Verify

Run `bun test` inside `packages/apisguru-apis-asuarez.dev-searchly-1.0-openapi/`.
