---
name: apisguru-apis-googleapis-com-analyticsreporting-v4-openapi
description: Call the Analytics Reporting API API (version v4, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-analyticsreporting-v4-openapi. Use when a task mentions Analytics Reporting API or operations such as analyticsreporting.reports.batchGet, analyticsreporting.userActivity.search.
---

# Analytics Reporting API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Analytics Reporting API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-analyticsreporting-v4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-analyticsreporting-v4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://analyticsreporting.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `analyticsreporting.reports.batchGet` — `POST /v4/reports:batchGet`: Returns the Analytics data.
- `analyticsreporting.userActivity.search` — `POST /v4/userActivity:search`: Returns User Activity data.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-analyticsreporting-v4-openapi/`.
