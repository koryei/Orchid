---
name: apisguru-apis-azure-com-machinelearningcompute-machinelear-91b96
description: Call the Machine Learning Compute Management Client API (version 2017-08-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearningcompute-machinelearningcompute-2017-08-01-preview-s. Use when a task mentions Machine Learning Compute Management Client or operations such as MachineLearningComputeListAvailableOperations, OperationalizationClustersListBySubscriptionId, OperationalizationClustersListByResourceGroup.
---

# Machine Learning Compute Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Machine Learning Compute Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearningcompute-machinelearningcompute-2017-08-01-preview-s/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearningcompute-machinelearningcompute-2017-08-01-preview-s/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `MachineLearningComputeListAvailableOperations` — `GET /providers/Microsoft.MachineLearningCompute/operations`: Gets all available operations.
- `OperationalizationClustersListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningCompute/operationalizationClusters`: Gets the operationalization clusters in the specified subscription.
- `OperationalizationClustersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters`: Gets the clusters in the specified resource group.
- `OperationalizationClustersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`: Gets the operationalization cluster resource view.
- `OperationalizationClustersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`: Create or update an operationalization cluster.
- `OperationalizationClustersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`: Deletes the specified cluster.
- `OperationalizationClustersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}`: The PATCH operation can be used to update only the tags for a cluster.
- `OperationalizationClustersCheckSystemServicesUpdatesAvailable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/checkSystemServicesUpdatesAvailable`: Checks if updates are available for system services in the cluster.
- `OperationalizationClustersListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/listKeys`: Gets the credentials for the specified cluster such as Storage, ACR and ACS credentials.
- `OperationalizationClustersUpdateSystemServices` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/updateSystemServices`: Updates system services in a cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearningcompute-machinelearningcompute-2017-08-01-preview-s/`.
