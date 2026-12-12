---
name: apisguru-apis-azure-com-sql-managedrestorabledroppeddataba-65a26
description: Call the SqlManagementClient API (version 2017-03-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-managedrestorabledroppeddatabasebackupshorttermretenion-2017-0. Use when a task mentions SqlManagementClient or operations such as ManagedRestorableDroppedDatabaseBackupShortTermRetentionPoliciesListByRestorableDroppedDatabase, ManagedRestorableDroppedDatabaseBackupShortTermRetentionPoliciesGet, ManagedRestorableDroppedDatabaseBackupShortTermRetentionPoliciesCreateOrUpdate.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-managedrestorabledroppeddatabasebackupshorttermretenion-2017-0/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-managedrestorabledroppeddatabasebackupshorttermretenion-2017-0/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ManagedRestorableDroppedDatabaseBackupShortTermRetentionPoliciesListByRestorableDroppedDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases/{restorableDroppedDatabaseId}/backupShortTermRetentionPolicies`: Gets a dropped database's short term retention policy list.
- `ManagedRestorableDroppedDatabaseBackupShortTermRetentionPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases/{restorableDroppedDatabaseId}/backupShortTermRetentionPolicies/{policyName}`: Gets a dropped database's short term retention policy.
- `ManagedRestorableDroppedDatabaseBackupShortTermRetentionPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases/{restorableDroppedDatabaseId}/backupShortTermRetentionPolicies/{policyName}`: Sets a database's long term retention policy.
- `ManagedRestorableDroppedDatabaseBackupShortTermRetentionPoliciesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/restorableDroppedDatabases/{restorableDroppedDatabaseId}/backupShortTermRetentionPolicies/{policyName}`: Sets a database's long term retention policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-managedrestorabledroppeddatabasebackupshorttermretenion-2017-0/`.
