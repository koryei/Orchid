---
name: apisguru-apis-nytimes-com-most-popular-api-2-0-0-openapi
description: Call the Most Popular API API (version 2.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nytimes.com-mostpopularapi-2.0.0-openapi. Use when a task mentions Most Popular API or operations such as GETmostemailed-section-time-period-json, GETmostshared-section-time-period-json, GETmostviewed-section-time-period-json.
---

# Most Popular API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Most Popular API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nytimes.com-most_popular_api-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nytimes.com-most_popular_api-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.nytimes.com/svc/mostpopular/v2`.
4. Authentication: API key (`api-key`).

## Operations (3)

- `GETmostemailed-section-time-period-json` — `GET /mostemailed/{section}/{time-period}.json`: Most Emailed by Section & Time Period
- `GETmostshared-section-time-period-json` — `GET /mostshared/{section}/{time-period}.json`: Most Shared by Section & Time Period
- `GETmostviewed-section-time-period-json` — `GET /mostviewed/{section}/{time-period}.json`: Most Viewed by Section & Time Period

## Verify

Run `bun test` inside `packages/apisguru-apis-nytimes.com-most_popular_api-2.0.0-openapi/`.
