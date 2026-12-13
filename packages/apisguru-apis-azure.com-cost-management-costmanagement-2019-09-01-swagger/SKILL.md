---
name: apisguru-apis-azure-com-cost-management-costmanagement-201-ec068
description: Call the CostManagementClient API (version 2019-09-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cost-management-costmanagement-2019-09-01-swagger. Use when a task mentions CostManagementClient or operations such as OperationsList, DimensionsListBySubscription, ExportsList.
---

# CostManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CostManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `OperationsList` — `GET /providers/Microsoft.CostManagement/operations`: Lists all of the available cost management REST API operations.
- `DimensionsListBySubscription` — `GET /{scope}/providers/Microsoft.CostManagement/dimensions`: Lists the dimensions by the defined scope.
- `ExportsList` — `GET /{scope}/providers/Microsoft.CostManagement/exports`: The operation to list all exports at the given scope.
- `ExportsGet` — `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}`: The operation to get the export for the defined scope by export name.
- `ExportsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}`: The operation to create or update a export.
- `ExportsDelete` — `DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}`: The operation to delete a export.
- `ExportsExecute` — `POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run`: The operation to execute a export.
- `ExportsGetExecutionHistory` — `GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory`: The operation to get the execution history of an export for the defined scope by export name.
- `QueryUsageByScope` — `POST /{scope}/providers/Microsoft.CostManagement/query`: Query the usage data for scope defined.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cost-management-costmanagement-2019-09-01-swagger/`.
