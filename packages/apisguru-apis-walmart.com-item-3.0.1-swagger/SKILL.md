---
name: apisguru-apis-walmart-com-item-3-0-1-swagger
description: Call the Item API API (version 3.0.1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-walmart.com-item-3.0.1-swagger. Use when a task mentions Item API or operations such as v2getFeedItemStatus, v2doPostMultiPart, v2getAllItemsStatus.
---

# Item API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Item API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-walmart.com-item-3.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-walmart.com-item-3.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://developer.walmart.com/proxy/item-api-doc-app/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `v2getFeedItemStatus` — `GET /v2/feeds`: Get status of an item feed
- `v2doPostMultiPart` — `POST /v2/feeds`: Upload an item feed
- `v2getAllItemsStatus` — `GET /v2/feeds/{feedId}`: Get status of an item within a feed
- `v3getFeedItemStatus` — `GET /v3/feeds`: Get status of an item feed
- `v3doPostMultiPart` — `POST /v3/feeds`: Upload an item feed
- `v3getAllItemsStatus` — `GET /v3/feeds/{feedId}`: Get status of an item within a feed

## Verify

Run `bun test` inside `packages/apisguru-apis-walmart.com-item-3.0.1-swagger/`.
