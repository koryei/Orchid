---
name: apisguru-apis-azure-com-servicefabric-2017-07-01-preview-swagger
description: Call the ServiceFabricManagementClient API (version 2017-07-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-2017-07-01-preview-swagger. Use when a task mentions ServiceFabricManagementClient or operations such as OperationsList, ClustersList, ClusterVersionsList.
---

# ServiceFabricManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServiceFabricManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-2017-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-2017-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.ServiceFabric/operations`: Lists all of the available ServiceFabric Resource Manager REST API operations.
- `ClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters`: List cluster resource
- `ClusterVersionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions`: List cluster code versions by location
- `ClusterVersionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}`: Get cluster code versions
- `ClusterVersionsListByEnvironment` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions`: List cluster code versions by environment
- `ClusterVersionsGetByEnvironment` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`: Get cluster code versions by environment
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Get cluster resource
- `ClustersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Create a ServiceFabric cluster
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Delete cluster resource
- `ClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Update cluster configuration
- `ClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters`: List cluster resource by resource group

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-2017-07-01-preview-swagger/`.
