---
name: apisguru-apis-googleapis-com-analyticsdata-v1beta-openapi
description: Call the Google Analytics Data API API (version v1beta, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analyticsdata-v1beta-openapi. Use when a task mentions Google Analytics Data API or operations such as analyticsdata.properties.audienceExports.get, analyticsdata.properties.audienceExports.query, analyticsdata.properties.audienceExports.list.
---

# Google Analytics Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Analytics Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analyticsdata-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analyticsdata-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://analyticsdata.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `analyticsdata.properties.audienceExports.get` — `GET /v1beta/{name}`: Gets configuration metadata about a specific audience export.
- `analyticsdata.properties.audienceExports.query` — `POST /v1beta/{name}:query`: Retrieves an audience export of users.
- `analyticsdata.properties.audienceExports.list` — `GET /v1beta/{parent}/audienceExports`: Lists all audience exports for a property.
- `analyticsdata.properties.audienceExports.create` — `POST /v1beta/{parent}/audienceExports`: Creates an audience export for later retrieval.
- `analyticsdata.properties.batchRunPivotReports` — `POST /v1beta/{property}:batchRunPivotReports`: Returns multiple pivot reports in a batch.
- `analyticsdata.properties.batchRunReports` — `POST /v1beta/{property}:batchRunReports`: Returns multiple reports in a batch.
- `analyticsdata.properties.checkCompatibility` — `POST /v1beta/{property}:checkCompatibility`: This compatibility method lists dimensions and metrics that can be added to a report request and…
- `analyticsdata.properties.runPivotReport` — `POST /v1beta/{property}:runPivotReport`: Returns a customized pivot report of your Google Analytics event data.
- `analyticsdata.properties.runRealtimeReport` — `POST /v1beta/{property}:runRealtimeReport`: Returns a customized report of realtime event data for your property.
- `analyticsdata.properties.runReport` — `POST /v1beta/{property}:runReport`: Returns a customized report of your Google Analytics event data.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analyticsdata-v1beta-openapi/`.
