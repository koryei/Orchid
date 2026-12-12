---
name: apisguru-apis-visualcrossing-com-weather-4-6-openapi
description: Call the Visual Crossing Weather API API (version 4.6, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-visualcrossing.com-weather-4.6-openapi. Use when a task mentions Visual Crossing Weather API or operations such as GET /VisualCrossingWebServices/rest/services/timeline/{location}, GET /VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}, GET /VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}/{enddate}.
---

# Visual Crossing Weather API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Visual Crossing Weather API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-visualcrossing.com-weather-4.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-visualcrossing.com-weather-4.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://weather.visualcrossing.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `GET /VisualCrossingWebServices/rest/services/timeline/{location}`: Historical and Forecast Weather API
- `GET /VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}`: Historical and Forecast Weather API
- `GET /VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}/{enddate}`: Historical and Forecast Weather API
- `GET /VisualCrossingWebServices/rest/services/weatherdata/forecast`: Weather Forecast API
- `GET /VisualCrossingWebServices/rest/services/weatherdata/history`: Retrieves hourly or daily historical weather records.

## Verify

Run `bun test` inside `packages/apisguru-apis-visualcrossing.com-weather-4.6-openapi/`.
