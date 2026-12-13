---
name: apisguru-apis-googleapis-com-businessprofileperformance-v1-f86aa
description: Call the Business Profile Performance API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-businessprofileperformance-v1-openapi. Use when a task mentions Business Profile Performance API or operations such as businessprofileperformance.locations.fetchMultiDailyMetricsTimeSeries, businessprofileperformance.locations.getDailyMetricsTimeSeries, businessprofileperformance.locations.searchkeywords.impressions.monthly.list.
---

# Business Profile Performance API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Business Profile Performance API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-businessprofileperformance-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-businessprofileperformance-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://businessprofileperformance.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `businessprofileperformance.locations.fetchMultiDailyMetricsTimeSeries` — `GET /v1/{location}:fetchMultiDailyMetricsTimeSeries`: Returns the values for each date from a given time range and optionally the sub entity type, where…
- `businessprofileperformance.locations.getDailyMetricsTimeSeries` — `GET /v1/{name}:getDailyMetricsTimeSeries`: Returns the values for each date from a given time range that are associated with the specific…
- `businessprofileperformance.locations.searchkeywords.impressions.monthly.list` — `GET /v1/{parent}/searchkeywords/impressions/monthly`: Returns the search keywords used to find a business in search or maps.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-businessprofileperformance-v1-openapi/`.
