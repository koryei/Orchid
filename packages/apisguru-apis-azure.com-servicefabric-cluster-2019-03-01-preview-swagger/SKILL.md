---
name: apisguru-apis-azure-com-servicefabric-cluster-2019-03-01-p-fa81f
description: Call the ServiceFabricManagementClient API (version 2019-03-01-preview, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-preview-swagger. Use when a task mentions ServiceFabricManagementClient or operations such as OperationsList, ClustersList, ClusterVersionsList.
---

# ServiceFabricManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServiceFabricManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.ServiceFabric/operations`: Lists all of the available Service Fabric resource provider API operations.
- `ClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters`: Gets the list of Service Fabric cluster resources created in the specified subscription.
- `ClusterVersionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions`: Gets the list of Service Fabric cluster code versions available for the specified location.
- `ClusterVersionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}`: Gets information about a Service Fabric cluster code version available in the specified location.
- `ClusterVersionsListByEnvironment` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions`: Gets the list of Service Fabric cluster code versions available for the specified environment.
- `ClusterVersionsGetByEnvironment` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}`: Gets information about a Service Fabric cluster code version available for the specified…
- `ClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Gets a Service Fabric cluster resource.
- `ClustersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Creates or updates a Service Fabric cluster resource.
- `ClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Deletes a Service Fabric cluster resource.
- `ClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`: Updates the configuration of a Service Fabric cluster resource.
- `ClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters`: Gets the list of Service Fabric cluster resources created in the specified resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servicefabric-cluster-2019-03-01-preview-swagger/`.
