---
name: apisguru-apis-azure-com-sql-deprecated-2014-04-01-swagger
description: Call the Azure SQL Database API (version 2014-04-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-deprecated-2014-04-01-swagger. Use when a task mentions Azure SQL Database or operations such as ExtensionsListByDatabase, ExtensionsGet, TransparentDataEncryptionConfigurationsListByDatabase.
---

# Azure SQL Database

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-deprecated-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-deprecated-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ExtensionsListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extensions`: Gets database extensions.
- `ExtensionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extensions/{extensionName}`: Gets a database extension.
- `TransparentDataEncryptionConfigurationsListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption`: Gets a list of a database's transparent data encryption configurations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-deprecated-2014-04-01-swagger/`.
