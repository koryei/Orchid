---
name: apisguru-apis-azure-com-sql-backuplongtermretentionvaults-e4751
description: Call the Azure SQL Server Backup Long Term Retention Vault API (version 2014-04-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-backuplongtermretentionvaults-2014-04-01-swagger. Use when a task mentions Azure SQL Server Backup Long Term Retention Vault or operations such as BackupLongTermRetentionVaultsListByServer, BackupLongTermRetentionVaultsGet, BackupLongTermRetentionVaultsCreateOrUpdate.
---

# Azure SQL Server Backup Long Term Retention Vault

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Server Backup Long Term Retention Vault API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-backuplongtermretentionvaults-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-backuplongtermretentionvaults-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `BackupLongTermRetentionVaultsListByServer` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/backupLongTermRetentionVaults`: Gets server backup long term retention vaults in a server
- `BackupLongTermRetentionVaultsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/backupLongTermRetentionVaults/{backupLongTermRetentionVaultName}`: Gets a server backup long term retention vault
- `BackupLongTermRetentionVaultsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/backupLongTermRetentionVaults/{backupLongTermRetentionVaultName}`: Updates a server backup long term retention vault

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-backuplongtermretentionvaults-2014-04-01-swagger/`.
