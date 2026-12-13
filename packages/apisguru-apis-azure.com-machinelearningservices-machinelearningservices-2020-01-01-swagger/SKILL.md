---
name: apisguru-apis-azure-com-machinelearningservices-machinelea-8b0d9
description: Call the Azure Machine Learning Workspaces API (version 2020-01-01, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2020-01-01-swagger. Use when a task mentions Azure Machine Learning Workspaces or operations such as OperationsList, QuotasList, QuotasUpdate.
---

# Azure Machine Learning Workspaces

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Machine Learning Workspaces API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2020-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2020-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `OperationsList` — `GET /providers/Microsoft.MachineLearningServices/operations`: Lists all of the available Azure Machine Learning Workspaces REST API operations.
- `QuotasList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/Quotas`: Gets the currently assigned Workspace Quotas based on VMFamily.
- `QuotasUpdate` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/updateQuotas`: Update quota for each VM family in workspace.
- `UsagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages`: Gets the current usage information as well as limits for AML resources for given subscription and…
- `VirtualMachineSizesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes`: Returns supported VM Sizes in a location
- `WorkspacesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces`: Lists all the available machine learning workspaces under the specified subscription.
- `ListSkus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces/skus`: Lists all skus with associated features
- `WorkspacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces`: Lists all the available machine learning workspaces under the specified resource group.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Gets the properties of the specified machine learning workspace.
- `WorkspacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Creates or updates a workspace with the specified parameters.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Deletes a machine learning workspace.
- `WorkspacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}`: Updates a machine learning workspace with the specified parameters.
- `MachineLearningComputeListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes`: Gets computes in specified workspace.
- `MachineLearningComputeGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: Gets compute definition by its name.
- `MachineLearningComputeCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: Creates or updates compute.
- `MachineLearningComputeDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: Deletes specified Machine Learning compute.
- `MachineLearningComputeUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`: Updates properties of a compute.
- `MachineLearningComputeListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listKeys`: Gets secrets related to Machine Learning compute (storage keys, service credentials, etc).
- `MachineLearningComputeListNodes` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listNodes`: Get the details (e.g IP address, port etc) of all the compute nodes in the compute.
- `WorkspaceFeaturesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/features`: Lists all enabled features for a workspace
- `WorkspacesListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/listKeys`: Lists all the keys associated with this workspace.
- `PrivateEndpointConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`: Gets the specified private endpoint connection associated with the workspace.
- `PrivateEndpointConnectionsPut` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`: Update the state of specified private endpoint connection associated with the workspace.
- `PrivateEndpointConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/privateEndpointConnections/{privateEndpointConnectionName}`: Deletes the specified private endpoint connection associated with the workspace.
- `PrivateLinkResourcesListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/privateLinkResources`: Gets the private link resources that need to be created for a workspace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2020-01-01-swagger/`.
