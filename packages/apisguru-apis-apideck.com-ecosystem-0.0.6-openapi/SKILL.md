---
name: apisguru-apis-apideck-com-ecosystem-0-0-6-openapi
description: Call the Ecosystem API API (version 0.0.6, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-ecosystem-0.0.6-openapi. Use when a task mentions Ecosystem API or operations such as ecosystemsOne, categoriesAll, categoriesOne.
---

# Ecosystem API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ecosystem API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-ecosystem-0.0.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-ecosystem-0.0.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.apideck.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `ecosystemsOne` — `GET /ecosystems/{ecosystem_id}`: Get ecosystem
- `categoriesAll` — `GET /ecosystems/{ecosystem_id}/categories`: List categories
- `categoriesOne` — `GET /ecosystems/{ecosystem_id}/categories/{id}`: Get category
- `categoryListingsAll` — `GET /ecosystems/{ecosystem_id}/categories/{id}/listings`: List category listings
- `collectionsAll` — `GET /ecosystems/{ecosystem_id}/collections`: List collections
- `collectionsOne` — `GET /ecosystems/{ecosystem_id}/collections/{id}`: Get collection
- `collectionListingsAll` — `GET /ecosystems/{ecosystem_id}/collections/{id}/listings`: List collection listings
- `listingsAll` — `GET /ecosystems/{ecosystem_id}/listings`: List listings
- `listingsOne` — `GET /ecosystems/{ecosystem_id}/listings/{id}`: Get listing
- `productsAll` — `GET /ecosystems/{ecosystem_id}/products`: List products
- `productsOne` — `GET /ecosystems/{ecosystem_id}/products/{id}`: Get product
- `productListingsAll` — `GET /ecosystems/{ecosystem_id}/products/{id}/listings`: List product listings

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-ecosystem-0.0.6-openapi/`.
