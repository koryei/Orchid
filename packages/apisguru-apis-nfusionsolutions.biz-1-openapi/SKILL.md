---
name: apisguru-apis-nfusionsolutions-biz-1-openapi
description: Call the nFusion Solutions Market Data API API (version 1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nfusionsolutions.biz-1-openapi. Use when a task mentions nFusion Solutions Market Data API or operations such as CurrenciesHistoryGET, CurrenciesSupportedCurrenciesHistoryGET, CurrenciesRateGET.
---

# nFusion Solutions Market Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the nFusion Solutions Market Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nfusionsolutions.biz-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nfusionsolutions.biz-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nfusionsolutions.biz`.
4. Authentication: API key (`token`).

## Operations (17)

- `CurrenciesHistoryGET` — `GET /api/v1/Currencies/history`: Get historical prices for requested currency pairs
- `CurrenciesSupportedCurrenciesHistoryGET` — `GET /api/v1/Currencies/history/supported`: Get list of currency pairs supported by the history endpoint
- `CurrenciesRateGET` — `GET /api/v1/Currencies/rate`: Get latest mid rate for requested currency pairs
- `CurrenciesSupportedCurrenciesRateGET` — `GET /api/v1/Currencies/rate/supported`: Get list of currencies supported by the rate endpoint
- `CurrenciesSummaryGET` — `GET /api/v1/Currencies/summary`: Get latest Summary for requested currency pairs
- `CurrenciesSupportedCurrenciesSummaryGET` — `GET /api/v1/Currencies/summary/supported`: Get list of currency pairs supported by the Summary endpoint
- `MetalsBenchmarkHistoryGET` — `GET /api/v1/Metals/benchmark/history`: Get historical benchmark prices for requested metals
- `MetalsBenchmarkSummaryGET` — `GET /api/v1/Metals/benchmark/summary`: Get latest Benchmark prices for requested metals
- `MetalsBenchmarkSupportedMetalsGET` — `GET /api/v1/Metals/benchmark/supported`: Get list of symbols supported by the benchmark endpoints
- `MetalsSpotHistoryGET` — `GET /api/v1/Metals/spot/history`: Get historical Spot prices for requested metals
- `MetalsSpotHistoricalPerformanceGET` — `GET /api/v1/Metals/spot/performance`: Get Historical Performance for requested metals
- `MetalsSpotAnnualHistoricalPerformanceGET` — `GET /api/v1/Metals/spot/performance/annual`: Get Historical Annual Performance for requested metals
- `MetalsSpotRatioHistoryGET` — `GET /api/v1/Metals/spot/ratio/history`: Get historical Spot Ratio prices for requested metals
- `MetalsSpotRatioSummaryGET` — `GET /api/v1/Metals/spot/ratio/summary`: Get latest Spot Summary for requested metal ratios
- `MetalsSpotSummaryGET` — `GET /api/v1/Metals/spot/summary`: Get latest Spot Summary for requested metals
- `MetalsSpotSupportedMetalsGET` — `GET /api/v1/Metals/spot/supported`: Get list of symbols supported by the spot endpoints
- `MetalsSupportedCurrenciesMetalsGET` — `GET /api/v1/Metals/supported/currency`: Get list of currencies supported by metals endpoints for currency conversion

## Verify

Run `bun test` inside `packages/apisguru-apis-nfusionsolutions.biz-1-openapi/`.
