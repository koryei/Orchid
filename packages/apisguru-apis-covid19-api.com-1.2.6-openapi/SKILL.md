---
name: apisguru-apis-covid19-api-com-1-2-6-openapi
description: Call the COVID-19 data API API (version 1.2.6, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-covid19-api.com-1.2.6-openapi. Use when a task mentions COVID-19 data API or operations such as getLatestCountryDataByName, getLatestAllCountries, getLatestCountryDataByCode.
---

# COVID-19 data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the COVID-19 data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-covid19-api.com-1.2.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-covid19-api.com-1.2.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `getLatestCountryDataByName` — `GET /country`: getLatestCountryDataByName
- `getLatestAllCountries` — `GET /country/all`: getLatestAllCountries
- `getLatestCountryDataByCode` — `GET /country/code`: getLatestCountryDataByCode
- `getListOfCountries` — `GET /help/countries`: getListOfCountries
- `getDailyReportAllCountries` — `GET /report/country/all`: getDailyReportAllCountries
- `getDailyReportByCountryCode` — `GET /report/country/code`: getDailyReportByCountryCode
- `getDailyReportByCountryName` — `GET /report/country/name`: getDailyReportByCountryName
- `getDailyReportTotals` — `GET /report/totals`: getDailyReportTotals
- `getLatestTotals` — `GET /totals`: getLatestTotals

## Verify

Run `bun test` inside `packages/apisguru-apis-covid19-api.com-1.2.6-openapi/`.
