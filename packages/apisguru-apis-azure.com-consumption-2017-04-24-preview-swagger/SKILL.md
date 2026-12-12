---
name: apisguru-apis-azure-com-consumption-2017-04-24-preview-swagger
description: Call the ConsumptionManagementClient API (version 2017-04-24-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-consumption-2017-04-24-preview-swagger. Use when a task mentions ConsumptionManagementClient or operations such as OperationsList, UsageDetailsList.
---

# ConsumptionManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ConsumptionManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-consumption-2017-04-24-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-consumption-2017-04-24-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `OperationsList` — `GET /providers/Microsoft.Consumption/operations`: Lists all of the available consumption REST API operations.
- `UsageDetailsList` — `GET /{scope}/providers/Microsoft.Consumption/usageDetails`: Lists the usage details for a scope in reverse chronological order by billing period.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-consumption-2017-04-24-preview-swagger/`.
