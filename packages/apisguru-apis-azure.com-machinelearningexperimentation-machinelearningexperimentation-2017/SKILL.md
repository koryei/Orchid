---
name: apisguru-apis-azure-com-machinelearningexperimentation-mac-36cc8
description: Call the ML Team Account Management Client API (version 2017-05-01-preview, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearningexperimentation-machinelearningexperimentation-2017. Use when a task mentions ML Team Account Management Client or operations such as OperationsList, AccountsList, AccountsListByResourceGroup.
---

# ML Team Account Management Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ML Team Account Management Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearningexperimentation-machinelearningexperimentation-2017/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearningexperimentation-machinelearningexperimentation-2017/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `OperationsList` — `GET /providers/Microsoft.MachineLearningExperimentation/operations`: Lists all of the available Azure Machine Learning Team Accounts REST API operations.
- `AccountsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningExperimentation/accounts`: Lists all the available machine learning team accounts under the specified subscription.
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts`: Lists all the available machine learning team accounts under the specified resource group.
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}`: Gets the properties of the specified machine learning team account.
- `AccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}`: Creates or updates a team account with the specified parameters.
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}`: Deletes a machine learning team account.
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}`: Updates a machine learning team account with the specified parameters.
- `WorkspacesListByAccounts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces`: Lists all the available machine learning workspaces under the specified team account.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}`: Gets the properties of the specified machine learning workspace.
- `WorkspacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}`: Creates or updates a machine learning workspace with the specified parameters.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}`: Deletes a machine learning workspace.
- `WorkspacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}`: Updates a machine learning workspace with the specified parameters.
- `ProjectsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}`: Gets the properties of the specified machine learning project.
- `ProjectsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}`: Creates or updates a project with the specified parameters.
- `ProjectsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}`: Deletes a project.
- `ProjectsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}`: Updates a project with the specified parameters.
- `ProjectsListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces{workspaceName}/projects`: Lists all the available machine learning projects under the specified workspace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearningexperimentation-machinelearningexperimentation-2017/`.
