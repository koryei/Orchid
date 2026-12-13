---
name: apisguru-apis-azure-com-containerservices-managedclusters-67e1d
description: Call the ContainerServiceClient API (version 2017-08-31, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerservices-managedclusters-2017-08-31-swagger. Use when a task mentions ContainerServiceClient or operations such as ManagedClustersList, ManagedClustersListByResourceGroup, ManagedClustersGet.
---

# ContainerServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerservices-managedclusters-2017-08-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerservices-managedclusters-2017-08-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `ManagedClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters`: Gets a list of managed clusters in the specified subscription.
- `ManagedClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters`: Lists managed clusters in the specified subscription and resource group.
- `ManagedClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Gets a managed cluster.
- `ManagedClustersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Creates or updates a managed cluster.
- `ManagedClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}`: Deletes a managed cluster.
- `ManagedClustersGetAccessProfiles` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}`: Gets access profile of a managed cluster.
- `ManagedClustersGetAccessProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential`: Gets an access profile of a managed cluster.
- `ManagedClustersGetUpgradeProfile` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default`: Gets upgrade profile for a managed cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerservices-managedclusters-2017-08-31-swagger/`.
