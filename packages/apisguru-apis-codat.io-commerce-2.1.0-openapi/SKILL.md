---
name: apisguru-apis-codat-io-commerce-2-1-0-openapi
description: Call the Commerce API API (version 2.1.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-codat.io-commerce-2.1.0-openapi. Use when a task mentions Commerce API or operations such as list-customers, list-disputes, get-company-info.
---

# Commerce API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Commerce API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-codat.io-commerce-2.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-codat.io-commerce-2.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.codat.io`.
4. Authentication: API key (`authheader`).

## Operations (11)

- `list-customers` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-customers`: List customers
- `list-disputes` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-disputes`: List disputes
- `get-company-info` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-info`: Get company info
- `list-locations` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-locations`: List locations
- `list-orders` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-orders`: List orders
- `list-payment-methods` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-paymentMethods`: List payment methods
- `list-payments` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-payments`: List payments
- `list-product-categories` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-productCategories`: List product categories
- `list-products` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-products`: List products
- `get-tax-components` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-taxComponents`: List tax components
- `list-transactions` — `GET /companies/{companyId}/connections/{connectionId}/data/commerce-transactions`: List transactions

## Verify

Run `bun test` inside `packages/apisguru-apis-codat.io-commerce-2.1.0-openapi/`.
