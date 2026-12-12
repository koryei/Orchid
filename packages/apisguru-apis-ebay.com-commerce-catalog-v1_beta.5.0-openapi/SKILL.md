---
name: apisguru-apis-ebay-com-commerce-catalog-v1-beta-5-0-openapi
description: Call the Catalog API API (version v1beta.5.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-commerce-catalog-v1beta.5.0-openapi. Use when a task mentions Catalog API or operations such as getProduct, search.
---

# Catalog API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Catalog API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-commerce-catalog-v1_beta.5.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-commerce-catalog-v1_beta.5.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (2)

- `getProduct` — `GET /product/{epid}`: This method retrieves details of the catalog product identified by the eBay product identifier…
- `search` — `GET /product_summary/search`: This method searches for and retrieves summaries of one or more products in the eBay catalog that…

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-commerce-catalog-v1_beta.5.0-openapi/`.
