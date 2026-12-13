---
name: apisguru-apis-azure-com-machinelearningservices-machinelea-7013c
description: Call the Azure Machine Learning Workspaces API (version 2018-03-01-preview, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-03-01-preview. Use when a task mentions Azure Machine Learning Workspaces or operations such as OperationsList, WorkspacesListBySubscription, WorkspacesListByResourceGroup.
---

# Azure Machine Learning Workspaces

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Machine Learning Workspaces API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-03-01-preview/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-03-01-preview/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `OperationsList` — `GET /providers/Microsoft.MachineLearningServices/operations`: Lists all of the available Azure Machine Learning Workspaces REST API operations.
- `WorkspacesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces`: Lists all the available machine learning workspaces under the specified subscription.
- `WorkspacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces`: Lists all the available machine learning workspaces under the specified resource group.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Gets the properties of the specified machine learning workspace.
- `WorkspacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Creates or updates a workspace with the specified parameters.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Deletes a machine learning workspace.
- `WorkspacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Updates a machine learning workspace with the specified parameters.
- `MachineLearningComputeListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes`: Gets computes in specified workspace.
- `MachineLearningComputeGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: Gets compute definition by its name.
- `MachineLearningComputeCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: Creates or updates compute.
- `MachineLearningComputeSystemUpdate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: System Update On Machine Learning compute.
- `MachineLearningComputeDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: Deletes specified Machine Learning compute.
- `MachineLearningComputeListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listKeys`: Gets secrets related to Machine Learning compute (storage keys, service credentials, etc).
- `WorkspacesListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/listKeys`: Lists all the keys associated with this workspace.
- `WorkspacesResyncKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/resyncKeys`: Resync all the keys associated with this workspace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-03-01-preview/`.
