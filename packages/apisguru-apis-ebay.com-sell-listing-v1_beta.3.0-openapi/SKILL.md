---
name: apisguru-apis-ebay-com-sell-listing-v1-beta-3-0-openapi
description: Call the Listing API API (version v1beta.3.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-sell-listing-v1beta.3.0-openapi. Use when a task mentions Listing API or operations such as createItemDraft.
---

# Listing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Listing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-sell-listing-v1_beta.3.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-sell-listing-v1_beta.3.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com{basePath}`.
4. Authentication: OAuth 2.0 (`apiauth`).

## Operations (1)

- `createItemDraft` — `POST /item_draft/`: This call gives Partners the ability to create an eBay draft of a item for their seller using…

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-sell-listing-v1_beta.3.0-openapi/`.
