---
name: apisguru-apis-polygon-io-1-0-0-swagger
description: Call the Polygon API (version 1.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-polygon.io-1.0.0-swagger. Use when a task mentions Polygon or operations such as GET /v1/companies, GET /v1/currencies, GET /v1/historic/agg/{size}/{symbol}/{date}.
---

# Polygon

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Polygon API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-polygon.io-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-polygon.io-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.polygon.io`.
4. Authentication: API key (`apiKey`).

## Operations (10)

- `GET /v1/companies`: Available Companies
- `GET /v1/currencies`: Available Currencies
- `GET /v1/historic/agg/{size}/{symbol}/{date}`: Historic Aggregates
- `GET /v1/historic/forex/{from}/{to}/{date}`: Historic Forex Ticks
- `GET /v1/historic/quotes/{symbol}/{date}`: Historic Quotes
- `GET /v1/historic/trades/{symbol}/{date}`: Historic Trades
- `GET /v1/last/currencies/{from}/{to}`: Last Trade for a Currency Pair
- `GET /v1/last/stocks/{symbol}`: Last Trade for a Symbol
- `GET /v1/last_quote/currencies/{from}/{to}`: Last Quote for a Currency Pair
- `GET /v1/last_quote/stocks/{symbol}`: Last Quote for a Symbol

## Verify

Run `bun test` inside `packages/apisguru-apis-polygon.io-1.0.0-swagger/`.
