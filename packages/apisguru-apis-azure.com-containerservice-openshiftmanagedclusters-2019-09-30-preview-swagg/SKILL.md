---
name: apisguru-apis-azure-com-containerservice-openshiftmanagedc-dc314
description: Call the ContainerServiceClient API (version 2019-09-30-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2019-09-30-preview-swagg. Use when a task mentions ContainerServiceClient or operations such as OpenShiftManagedClustersList, OpenShiftManagedClustersListByResourceGroup, OpenShiftManagedClustersGet.
---

# ContainerServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ContainerServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2019-09-30-preview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2019-09-30-preview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `OpenShiftManagedClustersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters`: Gets a list of OpenShift managed clusters in the specified subscription.
- `OpenShiftManagedClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters`: Lists OpenShift managed clusters in the specified subscription and resource group.
- `OpenShiftManagedClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`: Gets a OpenShift managed cluster.
- `OpenShiftManagedClustersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`: Creates or updates an OpenShift managed cluster.
- `OpenShiftManagedClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`: Deletes an OpenShift managed cluster.
- `OpenShiftManagedClustersUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}`: Updates tags on an OpenShift managed cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-containerservice-openshiftmanagedclusters-2019-09-30-preview-swagg/`.
