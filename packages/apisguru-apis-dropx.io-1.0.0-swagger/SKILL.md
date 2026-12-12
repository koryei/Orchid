---
name: apisguru-apis-dropx-io-1-0-0-swagger
description: Call the DropX API (version 1.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dropx.io-1.0.0-swagger. Use when a task mentions DropX or operations such as GET /products/, GET /products/link-search, GET /products/link-search-v2.
---

# DropX

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DropX API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dropx.io-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-dropx.io-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dropx.io/api/v1`.
4. Authentication: API key (`apikey`).

## Operations (7)

- `GET /products/`: Get product details by providing the product IDs
- `GET /products/link-search`: Search for similar products by providing a link to any e-commerce product.
- `GET /products/link-search-v2`: Search for similar products by providing a link to any e-commerce product.
- `GET /products/search`: Search for any product using title
- `GET /products/search-v2`: Search for any product using title
- `GET /products/title-search`: Search for any product using title
- `GET /users/usage`: Get API usuage details

## Verify

Run `bun test` inside `packages/apisguru-apis-dropx.io-1.0.0-swagger/`.
