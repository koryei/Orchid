---
name: apisguru-apis-shop-app-v1-openapi
description: Call the Shop API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-shop.app-v1-openapi. Use when a task mentions Shop or operations such as details, search.
---

# Shop

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Shop API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-shop.app-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-shop.app-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://server.shop.app`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `details` — `GET /openai/details`: Return more details about a list of products.
- `search` — `GET /openai/search`: Search for products

## Verify

Run `bun test` inside `packages/apisguru-apis-shop.app-v1-openapi/`.
