---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-74bc2
description: Call the ApiManagementClient API (version 2017-03-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimreports. Use when a task mentions ApiManagementClient or operations such as ReportsListByApi, ReportsListByUser, ReportsListByOperation.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimreports/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimreports/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (8)

- `ReportsListByApi` — `GET /reports/byApi`: Lists report records by API.
- `ReportsListByUser` — `GET /reports/byUser`: Lists report records by User.
- `ReportsListByOperation` — `GET /reports/byOperation`: Lists report records by API Operations.
- `ReportsListByProduct` — `GET /reports/byProduct`: Lists report records by Product.
- `ReportsListByGeo` — `GET /reports/byGeo`: Lists report records by geography.
- `ReportsListBySubscription` — `GET /reports/bySubscription`: Lists report records by subscription.
- `ReportsListByTime` — `GET /reports/byTime`: Lists report records by Time.
- `ReportsListByRequest` — `GET /reports/byRequest`: Lists report records by Request.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimreports/`.
