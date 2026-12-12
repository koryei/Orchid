---
name: apisguru-apis-brainbi-net-1-0-0-openapi
description: Call the brainbi API (version 1.0.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-brainbi.net-1.0.0-openapi. Use when a task mentions brainbi or operations such as betaScrapeProductCopy, customers, loginAndGetBearerToken.
---

# brainbi

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the brainbi API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-brainbi.net-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-brainbi.net-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `,`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `betaScrapeProductCopy` — `GET /api/analyze/pricing`: BETA Scrape Product Copy
- `customers` — `GET /api/customers`: Customers
- `loginAndGetBearerToken` — `POST /api/login`: Login and get bearer token
- `logout` — `POST /api/logout`: Logout
- `orders` — `GET /api/orders`: Orders
- `orders1` — `DELETE /api/orders/1137`: Orders
- `products` — `GET /api/products`: Products
- `products1` — `DELETE /api/products/1137`: Products
- `register` — `POST /api/register`: Register
- `registerAndCreateStoreConnectionForWooCommerce` — `POST /api/register_woocommerce`: Register and Create Store Connection for WooCommerce
- `rules` — `GET /api/rule`: Rules
- `ruleData` — `GET /api/rule/ruleData/1`: Rule Data
- `ruleDataLatest` — `GET /api/rule/ruleData/1/latest`: Rule Data Latest
- `seoLatestRankings` — `GET /api/seo/ranking/latest`: SEO Latest Rankings

## Verify

Run `bun test` inside `packages/apisguru-apis-brainbi.net-1.0.0-openapi/`.
