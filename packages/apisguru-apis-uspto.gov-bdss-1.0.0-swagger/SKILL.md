---
name: apisguru-apis-uspto-gov-bdss-1-0-0-swagger
description: Call the Bulk Data Storage System Services API (version 1.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-uspto.gov-bdss-1.0.0-swagger. Use when a task mentions Bulk Data Storage System Services or operations such as getProductsWithLatestProductFiles, getProductsByName, getPopulartProducts.
---

# Bulk Data Storage System Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bulk Data Storage System Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-uspto.gov-bdss-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-uspto.gov-bdss-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/BDSS-API`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `getProductsWithLatestProductFiles` — `GET /products/all/latest`: Returns all products with Latest Files.
- `getProductsByName` — `GET /products/byname/{productName}`: Returns files associated with products (of level PRODUCT) based on their full or partial names.
- `getPopulartProducts` — `GET /products/popular`: Returns popular products along with latest files.
- `getProductsTree` — `GET /products/tree`: Returns products' hierarchical tree.
- `getProductSubTree` — `GET /products/tree/{shortName}`: Returns products' hierarchical subtree.
- `getProductsByShortName` — `GET /products/{shortName}`: Returns products along with their associated files by short names.
- `getLatestProductFilesByProductIdAndTime` — `GET /products/{shortName}/latest`: Returns products along with their latest files by short names.

## Verify

Run `bun test` inside `packages/apisguru-apis-uspto.gov-bdss-1.0.0-swagger/`.
