---
name: apisguru-apis-azure-com-machinelearning-workspaces-2019-10-539af
description: Call the Machine Learning Workspaces Management Client API (version 2019-10-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearning-workspaces-2019-10-01-swagger. Use when a task mentions Machine Learning Workspaces Management Client or operations such as OperationsList, WorkspacesList, WorkspacesListByResourceGroup.
---

# Machine Learning Workspaces Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Machine Learning Workspaces Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearning-workspaces-2019-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearning-workspaces-2019-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `OperationsList` — `GET /providers/Microsoft.MachineLearning/operations`: Lists all of the available Azure Machine Learning Studio REST API operations.
- `WorkspacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/workspaces`: Lists all the available machine learning workspaces under the specified subscription.
- `WorkspacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces`: Lists all the available machine learning workspaces under the specified resource group.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}`: Gets the properties of the specified machine learning workspace.
- `WorkspacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}`: Creates or updates a workspace with the specified parameters.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}`: Deletes a machine learning workspace.
- `WorkspacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}`: Updates a machine learning workspace with the specified parameters.
- `WorkspacesListWorkspaceKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}/listWorkspaceKeys`: List the authorization keys associated with this workspace.
- `WorkspacesResyncStorageKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}/resyncStorageKeys`: Resync storage keys associated with this workspace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearning-workspaces-2019-10-01-swagger/`.
