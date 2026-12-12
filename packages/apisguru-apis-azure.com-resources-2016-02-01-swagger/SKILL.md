---
name: apisguru-apis-azure-com-resources-2016-02-01-swagger
description: Call the ResourceManagementClient API (version 2016-02-01, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-2016-02-01-swagger. Use when a task mentions ResourceManagementClient or operations such as DeploymentsCalculateTemplateHash, ProvidersList, ProvidersGet.
---

# ResourceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ResourceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-2016-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-2016-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 35 shown)

- `DeploymentsCalculateTemplateHash` — `POST /providers/Microsoft.Resources/calculateTemplateHash`: Calculate the hash of the given template.
- `ProvidersList` — `GET /subscriptions/{subscriptionId}/providers`: Gets a list of resource providers.
- `ProvidersGet` — `GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}`: Gets a resource provider.
- `ProvidersRegister` — `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register`: Registers provider to be used with a subscription.
- `ProvidersUnregister` — `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister`: Unregisters provider from a subscription.
- `ResourceGroupsListResources` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources`: Get all of the resources under a subscription.
- `ResourcesMoveResources` — `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources`: Move resources from one resource group to another.
- `ResourceGroupsList` — `GET /subscriptions/{subscriptionId}/resourcegroups`: Gets a collection of resource groups.
- `ResourceGroupsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Get a resource group.
- `ResourceGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Create a resource group.
- `ResourceGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Delete resource group.
- `ResourceGroupsPatch` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Resource groups can be updated through a simple PATCH operation to a group address.
- `ResourceGroupsCheckExistence` — `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Checks whether resource group exists.
- `DeploymentOperationsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations`: Gets a list of deployments operations.
- `DeploymentOperationsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}`: Get a list of deployments operations.
- `ResourceGroupsExportTemplate` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate`: Captures the specified resource group as a template.
- `DeploymentsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/`: Get a list of deployments.
- `DeploymentsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`: Get a deployment.
- `DeploymentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`: Create a named template deployment using a template.
- `DeploymentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`: Delete deployment.
- `DeploymentsCheckExistence` — `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`: Checks whether deployment exists.
- `DeploymentsCancel` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel`: Cancel a currently running template deployment.
- `DeploymentsExportTemplate` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate`: Exports a deployment template.
- `DeploymentsValidate` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate`: Validate a deployment template.
- `ResourcesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`: Returns a resource belonging to a resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-2016-02-01-swagger/`.
