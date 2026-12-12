---
name: apisguru-apis-azure-com-resources-2015-11-01-swagger
description: Call the ResourceManagementClient API (version 2015-11-01, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-2015-11-01-swagger. Use when a task mentions ResourceManagementClient or operations such as DeploymentsCalculateTemplateHash, ResourceProviderOperationDetailsList, ProvidersList.
---

# ResourceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ResourceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-2015-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-2015-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 47 shown)

- `DeploymentsCalculateTemplateHash` — `POST /providers/Microsoft.Resources/calculateTemplateHash`: Calculate the hash of the given template.
- `ResourceProviderOperationDetailsList` — `GET /providers/{resourceProviderNamespace}/operations`: Gets a list of resource providers.
- `ProvidersList` — `GET /subscriptions/{subscriptionId}/providers`: Gets a list of resource providers.
- `PolicyAssignmentsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments`: Gets policy assignments of the subscription.
- `PolicyDefinitionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`: Gets policy definition.
- `PolicyDefinitionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`: Create or update policy definition.
- `PolicyDefinitionsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`: Deletes policy definition.
- `ProvidersGet` — `GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}`: Gets a resource provider.
- `ProvidersRegister` — `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register`: Registers provider to be used with a subscription.
- `ProvidersUnregister` — `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister`: Unregisters provider from a subscription.
- `PolicyAssignmentsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`: Gets policy assignments of the resource group.
- `ResourceGroupsListResources` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources`: Get all of the resources under a subscription.
- `ResourcesMoveResources` — `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources`: Begin moving resources.To determine whether the operation has finished processing the request…
- `ResourceGroupsList` — `GET /subscriptions/{subscriptionId}/resourcegroups`: Gets a collection of resource groups.
- `ResourceGroupsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Get a resource group.
- `ResourceGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Create a resource group.
- `ResourceGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Begin deleting resource group.To determine whether the operation has finished processing the…
- `ResourceGroupsPatch` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Resource groups can be updated through a simple PATCH operation to a group address.
- `ResourceGroupsCheckExistence` — `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`: Checks whether resource group exists.
- `DeploymentOperationsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations`: Gets a list of deployments operations.
- `DeploymentOperationsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}`: Get a list of deployments operations.
- `DeploymentsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/`: Get a list of deployments.
- `DeploymentsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`: Get a deployment.
- `DeploymentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`: Create a named template deployment using a template.
- `DeploymentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`: Begin deleting deployment.To determine whether the operation has finished processing the request…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-2015-11-01-swagger/`.
