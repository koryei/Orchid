---
name: apisguru-apis-hsbc-com-product-2-2-1-swagger
description: Call the Product Finder API API (version 2.2.1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hsbc.com-product-2.2.1-swagger. Use when a task mentions Product Finder API or operations such as GET /open-banking/v2.2/business-current-accounts, GET /open-banking/v2.2/commercial-credit-cards, GET /open-banking/v2.2/personal-current-accounts.
---

# Product Finder API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Product Finder API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hsbc.com-product-2.2.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hsbc.com-product-2.2.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dikpeqbnwi3kx.cloudfront.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (8)

- `GET /open-banking/v2.2/business-current-accounts`: This API will return data about all BCA products and is prepared to the Open Banking standards as…
- `GET /open-banking/v2.2/commercial-credit-cards`: This API will return data about all commercial credit cards products and is prepared to the Open…
- `GET /open-banking/v2.2/personal-current-accounts`: This API will return data about all PCA products and is prepared to the Open Banking standards as…
- `GET /open-banking/v2.2/unsecured-sme-loans`: This API will return data about all SME lending products and is prepared to the Open Banking…
- `GET /x-open-banking/v2.2/business-current-accounts/segment/{segment}`: This extended API will return data about all BCA products for the specified segment.
- `GET /x-open-banking/v2.2/commercial-credit-cards/segment/{segment}`: This extended API will return data about all commercial credit cards products for the specified…
- `GET /x-open-banking/v2.2/personal-current-accounts/segment/{segment}`: This extended API will return data about all PCA products for the specified segment.
- `GET /x-open-banking/v2.2/unsecured-sme-loans/segment/{segment}`: This extended API will return data about all SME lending products for the specified segment.

## Verify

Run `bun test` inside `packages/apisguru-apis-hsbc.com-product-2.2.1-swagger/`.
