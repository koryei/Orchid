---
name: apisguru-apis-parliament-uk-search-live-openapi
description: Call the UK Parliament Search Service API (version Live, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-search-live-openapi. Use when a task mentions UK Parliament Search Service or operations such as GET /description, GET /query, GET /query.{extension}.
---

# UK Parliament Search Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the UK Parliament Search Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-search-live-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-search-live-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.parliament.uk/search`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `GET /description`: OpenSearch description document
- `GET /query`: Search results
- `GET /query.{extension}`: Search results

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-search-live-openapi/`.
