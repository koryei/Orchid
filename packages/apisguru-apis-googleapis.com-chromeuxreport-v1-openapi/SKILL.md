---
name: apisguru-apis-googleapis-com-chromeuxreport-v1-openapi
description: Call the Chrome UX Report API API (version v1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-chromeuxreport-v1-openapi. Use when a task mentions Chrome UX Report API or operations such as chromeuxreport.records.queryHistoryRecord, chromeuxreport.records.queryRecord.
---

# Chrome UX Report API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chrome UX Report API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-chromeuxreport-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-chromeuxreport-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://chromeuxreport.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `chromeuxreport.records.queryHistoryRecord` — `POST /v1/records:queryHistoryRecord`: Queries the Chrome User Experience Report for a timeseries history record for a given site.
- `chromeuxreport.records.queryRecord` — `POST /v1/records:queryRecord`: Queries the Chrome User Experience for a single record for a given site.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-chromeuxreport-v1-openapi/`.
