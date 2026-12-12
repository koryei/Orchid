---
name: apisguru-apis-azure-com-sql-instancepools-2018-06-01-previ-17458
description: Call the SqlManagementClient API (version 2018-06-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-instancepools-2018-06-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as InstancePoolsList, InstancePoolsListByResourceGroup, InstancePoolsGet.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-instancepools-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-instancepools-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `InstancePoolsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/instancePools`: Gets a list of all instance pools in the subscription.
- `InstancePoolsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools`: Gets a list of instance pools in the resource group
- `InstancePoolsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}`: Gets an instance pool.
- `InstancePoolsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}`: Creates or updates an instance pool.
- `InstancePoolsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}`: Deletes an instance pool
- `InstancePoolsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/instancePools/{instancePoolName}`: Updates an instance pool.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-instancepools-2018-06-01-preview-swagger/`.
