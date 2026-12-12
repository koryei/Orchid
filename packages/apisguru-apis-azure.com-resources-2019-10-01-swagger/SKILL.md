---
name: apisguru-apis-azure-com-resources-2019-10-01-swagger
description: Call the ResourceManagementClient API (version 2019-10-01, 90 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-2019-10-01-swagger. Use when a task mentions ResourceManagementClient or operations such as ProvidersListAtTenantScope, DeploymentsListAtManagementGroupScope, DeploymentsGetAtManagementGroupScope.
---

# ResourceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ResourceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-2019-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-2019-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 90 shown)

- `ProvidersListAtTenantScope` — `GET /providers`: Gets all resource providers for the tenant.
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
- `DeploymentsListAtTenantScope` — `GET /providers/Microsoft.Resources/deployments/`: Get all the deployments at the tenant scope.
- `DeploymentsGetAtTenantScope` — `GET /providers/Microsoft.Resources/deployments/{deploymentName}`: Gets a deployment.
- `DeploymentsCreateOrUpdateAtTenantScope` — `PUT /providers/Microsoft.Resources/deployments/{deploymentName}`: Deploys resources at tenant scope.
- `DeploymentsDeleteAtTenantScope` — `DELETE /providers/Microsoft.Resources/deployments/{deploymentName}`: Deletes a deployment from the deployment history.
- `DeploymentsCheckExistenceAtTenantScope` — `HEAD /providers/Microsoft.Resources/deployments/{deploymentName}`: Checks whether the deployment exists.
- `DeploymentsCancelAtTenantScope` — `POST /providers/Microsoft.Resources/deployments/{deploymentName}/cancel`: Cancels a currently running template deployment.
- `DeploymentsExportTemplateAtTenantScope` — `POST /providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate`: Exports the template used for specified deployment.
- `DeploymentOperationsListAtTenantScope` — `GET /providers/Microsoft.Resources/deployments/{deploymentName}/operations`: Gets all deployments operations for a deployment.
- `DeploymentOperationsGetAtTenantScope` — `GET /providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}`: Gets a deployments operation.
- `DeploymentsValidateAtTenantScope` — `POST /providers/Microsoft.Resources/deployments/{deploymentName}/validate`: Validates whether the specified template is syntactically correct and will be accepted by Azure…
- `OperationsList` — `GET /providers/Microsoft.Resources/operations`: Lists all of the available Microsoft.Resources REST API operations.
- `ProvidersGetAtTenantScope` — `GET /providers/{resourceProviderNamespace}`: Gets the specified resource provider at the tenant level.
- `ProvidersList` — `GET /subscriptions/{subscriptionId}/providers`: Gets all resource providers for a subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-2019-10-01-swagger/`.
