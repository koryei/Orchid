---
name: apisguru-apis-azure-com-resources-2019-05-01-swagger
description: Call the ResourceManagementClient API (version 2019-05-01, 62 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-2019-05-01-swagger. Use when a task mentions ResourceManagementClient or operations such as DeploymentsListAtManagementGroupScope, DeploymentsGetAtManagementGroupScope, DeploymentsCreateOrUpdateAtManagementGroupScope.
---

# ResourceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ResourceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-2019-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-2019-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 62 shown)

- `DeploymentsListAtManagementGroupScope` — `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/`: Get all the deployments for a management group.
- `DeploymentsGetAtManagementGroupScope` — `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Gets a deployment.
- `DeploymentsCreateOrUpdateAtManagementGroupScope` — `PUT /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Deploys resources at management group scope.
- `DeploymentsDeleteAtManagementGroupScope` — `DELETE /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Deletes a deployment from the deployment history.
- `DeploymentsCheckExistenceAtManagementGroupScope` — `HEAD /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}`: Checks whether the deployment exists.
- `DeploymentsCancelAtManagementGroupScope` — `POST /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel`: Cancels a currently running template deployment.
- `DeploymentsExportTemplateAtManagementGroupScope` — `POST /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate`: Exports the template used for specified deployment.
- `DeploymentOperationsListAtManagementGroupScope` — `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations`: Gets all deployments operations for a deployment.
- `DeploymentOperationsGetAtManagementGroupScope` — `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}`: Gets a deployments operation.
- `DeploymentsValidateAtManagementGroupScope` — `POST /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate`: Validates whether the specified template is syntactically correct and will be accepted by Azure…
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

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-2019-05-01-swagger/`.
