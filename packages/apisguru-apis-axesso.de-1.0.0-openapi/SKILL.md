---
name: apisguru-apis-axesso-de-1-0-0-openapi
description: Call the Axesso Api API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-axesso.de-1.0.0-openapi. Use when a task mentions Axesso Api or operations such as requestBuyRecommendation, requestProduct, keywordSearch.
---

# Axesso Api

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Axesso Api API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-axesso.de-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-axesso.de-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.axesso.de`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `requestBuyRecommendation` — `GET /amz/amazon-lookup-buy-recommendations`: request buy recommendations to a given product
- `requestProduct` — `GET /amz/amazon-lookup-product`: lookup product information
- `keywordSearch` — `GET /amz/amazon-search-by-keyword`: fetch results auf a keyword search on Amazon
- `sortOptions` — `GET /amz/sort-options`: request available sort options to use in keyword search

## Verify

Run `bun test` inside `packages/apisguru-apis-axesso.de-1.0.0-openapi/`.
