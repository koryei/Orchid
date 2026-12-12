---
name: apisguru-apis-azure-com-sql-canceloperations-2017-03-01-pr-e017d
description: Call the SqlManagementClient API (version 2017-03-01-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-canceloperations-2017-03-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as DatabaseOperationsListByDatabase, DatabaseOperationsCancel.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-canceloperations-2017-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-canceloperations-2017-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `DatabaseOperationsListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/operations`: Gets a list of operations performed on the database.
- `DatabaseOperationsCancel` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/operations/{operationId}/cancel`: Cancels the asynchronous operation on the database.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-canceloperations-2017-03-01-preview-swagger/`.
