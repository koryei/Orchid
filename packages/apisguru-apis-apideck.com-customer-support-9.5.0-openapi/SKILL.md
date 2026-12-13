---
name: apisguru-apis-apideck-com-customer-support-9-5-0-openapi
description: Call the Customer Support API (version 9.5.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-customer-support-9.5.0-openapi. Use when a task mentions Customer Support or operations such as customersAll, customersAdd, customersOne.
---

# Customer Support

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Customer Support API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-customer-support-9.5.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-customer-support-9.5.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (5)

- `customersAll` — `GET /customer-support/customers`: List Customer Support Customers
- `customersAdd` — `POST /customer-support/customers`: Create Customer Support Customer
- `customersOne` — `GET /customer-support/customers/{id}`: Get Customer Support Customer
- `customersDelete` — `DELETE /customer-support/customers/{id}`: Delete Customer Support Customer
- `customersUpdate` — `PATCH /customer-support/customers/{id}`: Update Customer Support Customer

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-customer-support-9.5.0-openapi/`.
