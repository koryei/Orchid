---
name: apisguru-apis-sonar-trading-1-0-swagger
description: Call the Sonar Trading API (version 1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sonar.trading-1.0-swagger. Use when a task mentions Sonar Trading or operations such as GET /convert, GET /country/currencies, GET /digital/currencies.
---

# Sonar Trading

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Sonar Trading API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sonar.trading-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sonar.trading-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sonar.trading/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /convert`: Convert a currency amount to multiple other currencies
- `GET /country/currencies`: Return a list of all currencies of countries, available via service
- `GET /digital/currencies`: Return a list of all digital currencies, available via service
- `GET /history`: Return a historic rate for a currencies

## Verify

Run `bun test` inside `packages/apisguru-apis-sonar.trading-1.0-swagger/`.
