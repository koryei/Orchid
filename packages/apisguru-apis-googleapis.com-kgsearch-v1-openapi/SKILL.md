---
name: apisguru-apis-googleapis-com-kgsearch-v1-openapi
description: Call the Knowledge Graph Search API API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-kgsearch-v1-openapi. Use when a task mentions Knowledge Graph Search API or operations such as kgsearch.entities.search.
---

# Knowledge Graph Search API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Knowledge Graph Search API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-kgsearch-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-kgsearch-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://kgsearch.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `kgsearch.entities.search` — `GET /v1/entities:search`: Searches Knowledge Graph for entities that match the constraints.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-kgsearch-v1-openapi/`.
