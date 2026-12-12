---
name: apisguru-apis-openfintech-io-2017-08-24-swagger
description: Call the OpenFinTech.io API (version 2017-08-24, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openfintech.io-2017-08-24-swagger. Use when a task mentions OpenFinTech.io or operations such as GET /banks, GET /banks/{id}, GET /countries.
---

# OpenFinTech.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenFinTech.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openfintech.io-2017-08-24-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openfintech.io-2017-08-24-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.openfintech.io/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (18)

- `GET /banks`: List of banks
- `GET /banks/{id}`: Bank by ID
- `GET /countries`: List of countries
- `GET /countries/{id}`: Country by ID
- `GET /currencies`: List of currencies
- `GET /currencies/{id}`: Currency by ID
- `GET /deposit-methods`: List of deposit methods
- `GET /deposit-methods/{id}`: Deposit method by ID
- `GET /exchangers`: List of exchangers
- `GET /exchangers/{id}`: Exchanger by ID
- `GET /merchant-industries`: List of merchant industries
- `GET /merchant-industries/{id}`: Merchant industry by ID
- `GET /organizations`: List of organizations
- `GET /organizations/{id}`: Organization by ID
- `GET /payment-methods`: List of payment methods
- `GET /payment-methods/{id}`: Payment method by ID
- `GET /payment-providers`: List of payment providers
- `GET /payment-providers/{id}`: Payment provider by ID

## Verify

Run `bun test` inside `packages/apisguru-apis-openfintech.io-2017-08-24-swagger/`.
