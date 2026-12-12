---
name: apisguru-apis-azure-com-sql-restorepoints-2014-04-01-swagger
description: Call the Azure SQL Database Backup API (version 2014-04-01, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-restorepoints-2014-04-01-swagger. Use when a task mentions Azure SQL Database Backup or operations such as RestorePointsListByDatabase.
---

# Azure SQL Database Backup

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database Backup API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-restorepoints-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-restorepoints-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `RestorePointsListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/restorePoints`: Gets a list of database restore points.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-restorepoints-2014-04-01-swagger/`.
