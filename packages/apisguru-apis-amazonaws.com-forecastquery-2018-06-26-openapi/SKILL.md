---
name: apisguru-apis-amazonaws-com-forecastquery-2018-06-26-openapi
description: Call the Amazon Forecast Query Service API (version 2018-06-26, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-forecastquery-2018-06-26-openapi. Use when a task mentions Amazon Forecast Query Service or operations such as QueryForecast, QueryWhatIfForecast.
---

# Amazon Forecast Query Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Forecast Query Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-forecastquery-2018-06-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-forecastquery-2018-06-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://forecastquery.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `QueryForecast` — `POST /#X-Amz-Target=AmazonForecastRuntime.QueryForecast`: Retrieves a forecast for a single item, filtered by the supplied criteria.
- `QueryWhatIfForecast` — `POST /#X-Amz-Target=AmazonForecastRuntime.QueryWhatIfForecast`: Retrieves a what-if forecast.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-forecastquery-2018-06-26-openapi/`.
