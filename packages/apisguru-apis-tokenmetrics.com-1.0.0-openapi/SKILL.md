---
name: apisguru-apis-tokenmetrics-com-1-0-0-openapi
description: Call the Endpoints API (version 1.0.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tokenmetrics.com-1.0.0-openapi. Use when a task mentions Endpoints or operations such as correlation, indices, investorGrades.
---

# Endpoints

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Endpoints API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tokenmetrics.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tokenmetrics.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tokenmetrics.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (14)

- `correlation` — `GET /v1/correlation`: Correlation
- `indices` — `GET /v1/indices`: Indices
- `investorGrades` — `GET /v1/investor-grades`: Investor Grades
- `marketIndicator` — `GET /v1/market-indicator`: Market Indicator
- `price` — `GET /v1/price`: Price
- `pricePrediction` — `GET /v1/price-prediction`: Price Prediction
- `quantmetricsTier1` — `GET /v1/quantmetrics-tier-1`: Quantmetrics Tier 1
- `quantmetricsTier2` — `GET /v1/quantmetrics-tier-2`: Quantmetrics Tier 2
- `resistanceSupport` — `GET /v1/resistance-support`: Resistance & Support
- `scenarioAnalysis` — `GET /v1/scenario-analysis`: Scenario Analysis
- `sentiments` — `GET /v1/sentiments`: Sentiments
- `tokens` — `GET /v1/tokens`: Tokens
- `traderGrades` — `GET /v1/trader-grades`: Trader Grades
- `tradingIndicator` — `GET /v1/trading-indicator`: Trading Indicator

## Verify

Run `bun test` inside `packages/apisguru-apis-tokenmetrics.com-1.0.0-openapi/`.
