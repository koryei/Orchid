---
name: apisguru-apis-azure-com-operationsmanagement-operationsman-d7d39
description: Call the Azure Log Analytics - Operations Management API (version 2015-11-01-preview, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-operationsmanagement-operationsmanagement-2015-11-01-preview-swagg. Use when a task mentions Azure Log Analytics - Operations Management or operations such as OperationsList, ManagementAssociationsListBySubscription, ManagementConfigurationsListBySubscription.
---

# Azure Log Analytics - Operations Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Log Analytics - Operations Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-operationsmanagement-operationsmanagement-2015-11-01-preview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-operationsmanagement-operationsmanagement-2015-11-01-preview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (15)

- `OperationsList` — `GET /providers/Microsoft.OperationsManagement/operations`: Lists all of the available OperationsManagement Rest API operations.
- `ManagementAssociationsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationsManagement/ManagementAssociations`: Retrieves the ManagementAssociations list for the subscription
- `ManagementConfigurationsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationsManagement/ManagementConfigurations`: Retrieves the ManagementConfigurations list for the subscription
- `SolutionsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationsManagement/solutions`: Retrieves the solution list for the subscription
- `ManagementConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/ManagementConfigurations/{managementConfigurationName}`: Retrieve ManagementConfiguration.
- `ManagementConfigurationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/ManagementConfigurations/{managementConfigurationName}`: Create/Update ManagementConfiguration.
- `ManagementConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/ManagementConfigurations/{managementConfigurationName}`: Deletes the ManagementConfiguration
- `SolutionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions`: Retrieves the solution list for the subscription
- `SolutionsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}`: Retrieve solution.
- `SolutionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}`: Create/Update Solution.
- `SolutionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}`: Deletes the solution
- `SolutionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationsManagement/solutions/{solutionName}`: Patch a Solution.
- `ManagementAssociationsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.OperationsManagement/ManagementAssociations/{managementAssociationName}`: Retrieve ManagementAssociation.
- `ManagementAssociationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.OperationsManagement/ManagementAssociations/{managementAssociationName}`: Create/Update ManagementAssociation.
- `ManagementAssociationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{providerName}/{resourceType}/{resourceName}/providers/Microsoft.OperationsManagement/ManagementAssociations/{managementAssociationName}`: Deletes the ManagementAssociation

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-operationsmanagement-operationsmanagement-2015-11-01-preview-swagg/`.
