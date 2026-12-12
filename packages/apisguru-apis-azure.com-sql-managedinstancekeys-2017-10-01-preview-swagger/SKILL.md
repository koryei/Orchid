---
name: apisguru-apis-azure-com-sql-managedinstancekeys-2017-10-01-d9928
description: Call the SqlManagementClient API (version 2017-10-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-managedinstancekeys-2017-10-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as ManagedInstanceKeysListByInstance, ManagedInstanceKeysGet, ManagedInstanceKeysCreateOrUpdate.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-managedinstancekeys-2017-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-managedinstancekeys-2017-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `ManagedInstanceKeysListByInstance` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys`: Gets a list of managed instance keys.
- `ManagedInstanceKeysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys/{keyName}`: Gets a managed instance key.
- `ManagedInstanceKeysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys/{keyName}`: Creates or updates a managed instance key.
- `ManagedInstanceKeysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/keys/{keyName}`: Deletes the managed instance key with the given name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-managedinstancekeys-2017-10-01-preview-swagger/`.
