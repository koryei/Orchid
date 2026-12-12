---
name: apisguru-apis-oceandrivers-com-1-0-openapi
description: Call the ODWeather API (version 1.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-oceandrivers.com-1.0-openapi. Use when a task mentions ODWeather or operations such as compareStation, getAemetStation, getEasywind.
---

# ODWeather

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ODWeather API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-oceandrivers.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-oceandrivers.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.oceandrivers.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `compareStation` — `GET /v1.0/compareStation/{stationName}/`: Get forecast and realtime information for known points None
- `getAemetStation` — `GET /v1.0/getAemetStation/{stationName}/{period}/`: Get data from the aemet stations None
- `getEasywind` — `GET /v1.0/getEasyWind/{easywindId}/`: Get data from the easywind weather stations None
- `getEventStations` — `GET /v1.0/getEventStations/{eventId}/`: Get stations in an event None
- `getForecastPoints` — `GET /v1.0/getForecastPoints/{yatchclubid}/language/{language}`: Get forecast points of a yatchclub None
- `getForecastTimeSeries` — `GET /v1.0/getForecastTimeSeries/{latitude}/{longitude}/`: Get timeseries forecast information None
- `getForecastTimeSeriesWrf` — `GET /v1.0/getForecastTimeSeriesWrf/{latitude}/{longitude}/`: Get timeseries forecast information None
- `getSocibWeatherStation` — `GET /v1.0/getSocibWeatherStation/{stationName}/{period}/`: Get data from the socib bahia de palma buoy None
- `getWeatherDisplay` — `GET /v1.0/getWeatherDisplay/{stationName}/`: Get data from the weather display software None
- `getWebCams` — `GET /v1.0/getWebCams/`: Get forecast and realtime information for known points None

## Verify

Run `bun test` inside `packages/apisguru-apis-oceandrivers.com-1.0-openapi/`.
