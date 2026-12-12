---
name: apisguru-apis-azure-com-sql-virtualclusters-2015-05-01-pre-42196
description: Call the SqlManagementClient API (version 2015-05-01-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-sql-virtualclusters-2015-05-01-preview-swagger. Use when a task mentions SqlManagementClient or operations such as VirtualClustersList, VirtualClustersListByResourceGroup, VirtualClustersGet.
---

# SqlManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SqlManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-sql-virtualclusters-2015-05-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-sql-virtualclusters-2015-05-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `VirtualClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/virtualClusters`: Gets a list of all virtualClusters in the subscription.
- `VirtualClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters`: Gets a list of virtual clusters in a resource group.
- `VirtualClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}`: Gets a virtual cluster.
- `VirtualClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}`: Deletes a virtual cluster.
- `VirtualClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}`: Updates a virtual cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-sql-virtualclusters-2015-05-01-preview-swagger/`.
