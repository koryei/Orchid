---
name: apisguru-apis-intel-com-product-catalogue-0-1-0-swagger
description: Call the Intel Product Catalogue Service API (version 0.1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-intel.com-product-catalogue-0.1.0-swagger. Use when a task mentions Intel Product Catalogue Service or operations such as getCodeName, getorderinginfo, getProductList.
---

# Intel Product Catalogue Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Intel Product Catalogue Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-intel.com-product-catalogue-0.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-intel.com-product-catalogue-0.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://productapi.intel.com`.
4. Authentication: HTTP Basic (`BasicAuth`), API key (`ClientId`).

## Operations (4)

- `getCodeName` — `GET /api/products/get-codename`: 5. Get list of codename details for Intel products.
- `getorderinginfo` — `GET /api/products/get-ordering-info`: 3. Get ordering info for product id's requested.
- `getProductList` — `GET /api/products/get-products`: 1. Find products by product id or category id
- `getProductInfo` — `GET /api/products/get-products-info`: 2. Get complete product info with product id.

## Verify

Run `bun test` inside `packages/apisguru-apis-intel.com-product-catalogue-0.1.0-swagger/`.
