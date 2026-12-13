---
name: apisguru-apis-apideck-com-ecommerce-10-0-0-openapi
description: Call the Ecommerce API API (version 10.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-ecommerce-10.0.0-openapi. Use when a task mentions Ecommerce API or operations such as customersAll, customersOne, ordersAll.
---

# Ecommerce API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ecommerce API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-ecommerce-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-ecommerce-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (7)

- `customersAll` — `GET /ecommerce/customers`: List Customers
- `customersOne` — `GET /ecommerce/customers/{id}`: Get Customer
- `ordersAll` — `GET /ecommerce/orders`: List Orders
- `ordersOne` — `GET /ecommerce/orders/{id}`: Get Order
- `productsAll` — `GET /ecommerce/products`: List Products
- `productsOne` — `GET /ecommerce/products/{id}`: Get Product
- `storesOne` — `GET /ecommerce/store`: Get Store

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-ecommerce-10.0.0-openapi/`.
