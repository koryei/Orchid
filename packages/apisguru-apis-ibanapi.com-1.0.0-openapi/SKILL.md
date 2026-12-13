---
name: apisguru-apis-ibanapi-com-1-0-0-openapi
description: Call the IBANAPI OpenApi Documentation API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ibanapi.com-1.0.0-openapi. Use when a task mentions IBANAPI OpenApi Documentation or operations such as getBalance, validateIBAN, validateIBANBasic.
---

# IBANAPI OpenApi Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IBANAPI OpenApi Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ibanapi.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ibanapi.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.ibanapi.com/v1`.
4. Authentication: API key (`apikeysecurity`).

## Operations (3)

- `getBalance` — `GET /balance`: Get Account Balance
- `validateIBAN` — `GET /validate`: Validate IBAN
- `validateIBANBasic` — `GET /validate-basic`: Validate IBAN Basic

## Verify

Run `bun test` inside `packages/apisguru-apis-ibanapi.com-1.0.0-openapi/`.
