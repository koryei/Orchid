---
name: apisguru-apis-azure-com-sql-manageddatabasesecurityalertpo-d6c2b
description: Call the SqlManagementClient API (version 2017-03-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-manageddatabasesecurityalertpolicies-2017-03-01-preview-swagge. Use when a task mentions SqlManagementClient or operations such as ManagedDatabaseSecurityAlertPoliciesListByDatabase, ManagedDatabaseSecurityAlertPoliciesGet, ManagedDatabaseSecurityAlertPoliciesCreateOrUpdate.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-manageddatabasesecurityalertpolicies-2017-03-01-preview-swagge/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-manageddatabasesecurityalertpolicies-2017-03-01-preview-swagge/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ManagedDatabaseSecurityAlertPoliciesListByDatabase` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/securityAlertPolicies`: Gets a list of managed database's security alert policies.
- `ManagedDatabaseSecurityAlertPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/securityAlertPolicies/{securityAlertPolicyName}`: Gets a managed database's security alert policy.
- `ManagedDatabaseSecurityAlertPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/securityAlertPolicies/{securityAlertPolicyName}`: Creates or updates a database's security alert policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-manageddatabasesecurityalertpolicies-2017-03-01-preview-swagge/`.
