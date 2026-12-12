---
name: apisguru-apis-ean-search-org-1-50-0-swagger
description: Call the EAN-Search.org API API (version 1.50.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ean-search.org-1.50.0-swagger. Use when a task mentions EAN-Search.org API or operations such as barcode-image, barcode-lookup, barcode-prefix-search.
---

# EAN-Search.org API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EAN-Search.org API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ean-search.org-1.50.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ean-search.org-1.50.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ean-search.org`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (7)

- `barcode-image` — `GET /barcode-image`: Generate a PNG barcode image
- `barcode-lookup` — `GET /barcode-lookup`: Look up an EAN
- `barcode-prefix-search` — `GET /barcode-prefix-search`: Query the database for all barcodes with the same beginning
- `category-search` — `GET /category-search`: Search for products form a certain category
- `issuing-country` — `GET /issuing-country`: Search for a issuing country of a barcode
- `product-search` — `GET /product-search`: Search by product name
- `verify-checksum` — `GET /verify-checksum`: Verify the checksum of an EAN code

## Verify

Run `bun test` inside `packages/apisguru-apis-ean-search.org-1.50.0-swagger/`.
