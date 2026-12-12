---
name: apisguru-apis-goog-io-0-1-0-openapi
description: Call the goog.io Unoffical Google Search API API (version 0.1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-goog.io-0.1.0-openapi. Use when a task mentions goog.io Unoffical Google Search API or operations such as Get the status of the API service, Crawl, Images.
---

# goog.io Unoffical Google Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the goog.io Unoffical Google Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-goog.io-0.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-goog.io-0.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.goog.io`.
4. Authentication: API key (`apikey`).

## Operations (6)

- `Get the status of the API service` — `GET /`: Status
- `Crawl` — `GET /v1/crawl/{query}`: Crawl
- `Images` — `GET /v1/images/{query}`: Images
- `News` — `GET /v1/news/{query}`: News
- `Search` — `GET /v1/search/{query}`: Search
- `serp` — `POST /v1/serp/`: SERP

## Verify

Run `bun test` inside `packages/apisguru-apis-goog.io-0.1.0-openapi/`.
