---
name: apisguru-apis-azure-com-sql-backuplongtermretentionpolicie-5f472
description: Call the Azure SQL Database Backup Long Term Retention Policy API (version 2014-04-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-backuplongtermretentionpolicies-2014-04-01-swagger. Use when a task mentions Azure SQL Database Backup Long Term Retention Policy or operations such as BackupLongTermRetentionPoliciesListByDatabase, BackupLongTermRetentionPoliciesGet, BackupLongTermRetentionPoliciesCreateOrUpdate.
---

# Azure SQL Database Backup Long Term Retention Policy

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure SQL Database Backup Long Term Retention Policy API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-backuplongtermretentionpolicies-2014-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-backuplongtermretentionpolicies-2014-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `BackupLongTermRetentionPoliciesListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies`: Returns a database backup long term retention policy
- `BackupLongTermRetentionPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{backupLongTermRetentionPolicyName}`: Returns a database backup long term retention policy
- `BackupLongTermRetentionPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{backupLongTermRetentionPolicyName}`: Creates or updates a database backup long term retention policy

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-backuplongtermretentionpolicies-2014-04-01-swagger/`.
