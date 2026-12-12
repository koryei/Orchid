---
name: apisguru-apis-ebay-com-buy-marketing-v1-beta-2-0-openapi
description: Call the Buy Marketing API API (version v1beta.2.0, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ebay.com-buy-marketing-v1beta.2.0-openapi. Use when a task mentions Buy Marketing API or operations such as getMerchandisedProducts.
---

# Buy Marketing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Buy Marketing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ebay.com-buy-marketing-v1_beta.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ebay.com-buy-marketing-v1_beta.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ebay.com/buy/marketing/v1beta`.
4. Authentication: OAuth 2.0 (`ClientCredentials`).

## Operations (1)

- `getMerchandisedProducts` — `GET /merchandised_product`: This method returns an array of products based on the category and metric specified.

## Verify

Run `bun test` inside `packages/apisguru-apis-ebay.com-buy-marketing-v1_beta.2.0-openapi/`.
