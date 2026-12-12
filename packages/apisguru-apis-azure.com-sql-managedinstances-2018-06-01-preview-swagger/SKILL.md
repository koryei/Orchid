---
name: apisguru-apis-azure-com-sql-managedinstances-2018-06-01-pr-010ce
description: Call the SqlManagementClient API (version 2018-06-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-managedinstances-2018-06-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as ManagedInstancesList, ManagedInstancesListByInstancePool, ManagedInstancesListByResourceGroup.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-managedinstances-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-managedinstances-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `ManagedInstancesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/managedInstances`: Gets a list of all managed instances in the subscription.
- `ManagedInstancesListByInstancePool` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}/managedInstances`: Gets a list of all managed instances in an instance pool.
- `ManagedInstancesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances`: Gets a list of managed instances in a resource group.
- `ManagedInstancesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}`: Gets a managed instance.
- `ManagedInstancesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}`: Creates or updates a managed instance.
- `ManagedInstancesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}`: Deletes a managed instance.
- `ManagedInstancesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}`: Updates a managed instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-managedinstances-2018-06-01-preview-swagger/`.
