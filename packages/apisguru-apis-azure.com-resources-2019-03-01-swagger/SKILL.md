---
name: apisguru-apis-azure-com-resources-2019-03-01-swagger
description: Call the ResourceManagementClient API (version 2019-03-01, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-2019-03-01-swagger. Use when a task mentions ResourceManagementClient or operations such as DeploymentsCalculateTemplateHash, OperationsList, ProvidersList.
---

# ResourceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ResourceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-2019-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-2019-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 52 shown)

- `DeploymentsCalculateTemplateHash` — `POST /providers/Microsoft.Resources/calculateTemplateHash`: Calculate the hash of the given template.
- `OperationsList` — `GET /providers/Microsoft.Resources/operations`: Lists all of the available Microsoft.Resources REST API operations.
- `ProvidersList` — `GET /subscriptions/{subscriptionId}/providers`: Gets all resource providers for a subscription.
- `DeploymentsListAtSubscriptionScope` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/`: Get all the deployments for a subscription.
- `DeploymentsGetAtSubscriptionScope` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Gets a deployment.
- `DeploymentsCreateOrUpdateAtSubscriptionScope` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Deploys resources at subscription scope.
- `DeploymentsDeleteAtSubscriptionScope` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Deletes a deployment from the deployment history.
- `DeploymentsCheckExistenceAtSubscriptionScope` — `HEAD /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Checks whether the deployment exists.
- `DeploymentsCancelAtSubscriptionScope` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel`: Cancels a currently running template deployment.
- `DeploymentsExportTemplateAtSubscriptionScope` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate`: Exports the template used for specified deployment.
- `DeploymentOperationsListAtSubscriptionScope` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations`: Gets all deployments operations for a deployment.
- `DeploymentOperationsGetAtSubscriptionScope` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}`: Gets a deployments operation.
- `DeploymentsValidateAtSubscriptionScope` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate`: Validates whether the specified template is syntactically correct and will be accepted by Azure…
- `ProvidersGet` — `GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}`: Gets the specified resource provider.
- `ProvidersRegister` — `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register`: Registers a subscription with a resource provider.
- `ProvidersUnregister` — `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister`: Unregisters a subscription from a resource provider.
- `ResourcesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources`: Get all the resources for a resource group.
- `ResourcesMoveResources` — `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources`: Moves resources from one resource group to another resource group.
- `ResourcesValidateMoveResources` — `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources`: Validates whether resources can be moved from one resource group to another resource group.
- `ResourceGroupsList` — `GET /subscriptions/{subscriptionId}/resourcegroups`: Gets all the resource groups for a subscription.
- `ResourceGroupsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Gets a resource group.
- `ResourceGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Creates or updates a resource group.
- `ResourceGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Deletes a resource group.
- `ResourceGroupsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Updates a resource group.
- `ResourceGroupsCheckExistence` — `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Checks whether a resource group exists.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-2019-03-01-swagger/`.
