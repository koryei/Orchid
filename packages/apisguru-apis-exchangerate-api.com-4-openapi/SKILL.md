---
name: apisguru-apis-exchangerate-api-com-4-openapi
description: Call the ExchangeRate-API API (version 4, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-exchangerate-api.com-4-openapi. Use when a task mentions ExchangeRate-API or operations such as GET /latest/{basecurrency}.
---

# ExchangeRate-API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ExchangeRate-API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-exchangerate-api.com-4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-exchangerate-api.com-4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.exchangerate-api.com/v4`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `GET /latest/{base_currency}`: Returns latest exchange rates in parameter-supplied base currency.

## Verify

Run `bun test` inside `packages/apisguru-apis-exchangerate-api.com-4-openapi/`.
