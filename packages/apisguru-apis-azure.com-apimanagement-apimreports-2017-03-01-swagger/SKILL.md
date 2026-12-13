---
name: apisguru-apis-azure-com-apimanagement-apimreports-2017-03-a309f
description: Call the ApiManagementClient API (version 2017-03-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimreports-2017-03-01-swagger. Use when a task mentions ApiManagementClient or operations such as ReportsListByApi, ReportsListByGeo, ReportsListByOperation.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimreports-2017-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimreports-2017-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apimkey`).

## Operations (8)

- `ReportsListByApi` — `GET /reports/byApi`: Lists report records by API.
- `ReportsListByGeo` — `GET /reports/byGeo`: Lists report records by geography.
- `ReportsListByOperation` — `GET /reports/byOperation`: Lists report records by API Operations.
- `ReportsListByProduct` — `GET /reports/byProduct`: Lists report records by Product.
- `ReportsListByRequest` — `GET /reports/byRequest`: Lists report records by Request.
- `ReportsListBySubscription` — `GET /reports/bySubscription`: Lists report records by subscription.
- `ReportsListByTime` — `GET /reports/byTime`: Lists report records by Time.
- `ReportsListByUser` — `GET /reports/byUser`: Lists report records by User.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimreports-2017-03-01-swagger/`.
