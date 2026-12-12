---
name: apisguru-apis-walmart-com-price-1-0-0-openapi
description: Call the Price Management API (version 1.0.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-walmart.com-price-1.0.0-openapi. Use when a task mentions Price Management or operations such as optCapProgramInPrice, priceBulkUploads, updatePrice.
---

# Price Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Price Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-walmart.com-price-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-walmart.com-price-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://marketplace.walmartapis.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `optCapProgramInPrice` — `POST /v3/cppreference`: Set up CAP SKU All
- `priceBulkUploads` — `POST /v3/feeds`: Update bulk prices (Multiple)
- `updatePrice` — `PUT /v3/price`: Update a price
- `getStrategies` — `GET /v3/repricer/strategies`: List of Repricer Strategies
- `createStrategy` — `POST /v3/repricer/strategy`: Create Repricer Strategy
- `updateStrategy` — `PUT /v3/repricer/strategy/{strategyCollectionId}`: Update Repricer Strategy
- `deleteStrategy` — `DELETE /v3/repricer/strategy/{strategyCollectionId}`: Delete Repricer Strategy
- `getRepricerFeed` — `POST /v3/repricerFeeds`: Assign/Unassign items to/from Repricer Strategy

## Verify

Run `bun test` inside `packages/apisguru-apis-walmart.com-price-1.0.0-openapi/`.
