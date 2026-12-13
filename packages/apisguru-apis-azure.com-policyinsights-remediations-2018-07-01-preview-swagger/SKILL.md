---
name: apisguru-apis-azure-com-policyinsights-remediations-2018-0-36add
description: Call the RemediationsClient API (version 2018-07-01-preview, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-policyinsights-remediations-2018-07-01-preview-swagger. Use when a task mentions RemediationsClient or operations such as RemediationsListForManagementGroup, RemediationsGetAtManagementGroup, RemediationsCreateOrUpdateAtManagementGroup.
---

# RemediationsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the RemediationsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-policyinsights-remediations-2018-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-policyinsights-remediations-2018-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (24)

- `RemediationsListForManagementGroup` — `GET /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations`: Gets all remediations for the management group.
- `RemediationsGetAtManagementGroup` — `GET /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Gets an existing remediation at management group scope.
- `RemediationsCreateOrUpdateAtManagementGroup` — `PUT /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Creates or updates a remediation at management group scope.
- `RemediationsDeleteAtManagementGroup` — `DELETE /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Deletes an existing remediation at management group scope.
- `RemediationsCancelAtManagementGroup` — `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel`: Cancels a remediation at management group scope.
- `RemediationsListDeploymentsAtManagementGroup` — `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments`: Gets all deployments for a remediation at management group scope.
- `RemediationsListForSubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations`: Gets all remediations for the subscription.
- `RemediationsGetAtSubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Gets an existing remediation at subscription scope.
- `RemediationsCreateOrUpdateAtSubscription` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Creates or updates a remediation at subscription scope.
- `RemediationsDeleteAtSubscription` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Deletes an existing remediation at subscription scope.
- `RemediationsCancelAtSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel`: Cancels a remediation at subscription scope.
- `RemediationsListDeploymentsAtSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments`: Gets all deployments for a remediation at subscription scope.
- `RemediationsListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations`: Gets all remediations for the subscription.
- `RemediationsGetAtResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Gets an existing remediation at resource group scope.
- `RemediationsCreateOrUpdateAtResourceGroup` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Creates or updates a remediation at resource group scope.
- `RemediationsDeleteAtResourceGroup` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Deletes an existing remediation at resource group scope.
- `RemediationsCancelAtResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel`: Cancels a remediation at resource group scope.
- `RemediationsListDeploymentsAtResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments`: Gets all deployments for a remediation at resource group scope.
- `RemediationsListForResource` — `GET /{resourceId}/providers/Microsoft.PolicyInsights/remediations`: Gets all remediations for a resource.
- `RemediationsGetAtResource` — `GET /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Gets an existing remediation at resource scope.
- `RemediationsCreateOrUpdateAtResource` — `PUT /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Creates or updates a remediation at resource scope.
- `RemediationsDeleteAtResource` — `DELETE /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}`: Deletes an existing remediation at individual resource scope.
- `RemediationsCancelAtResource` — `POST /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/cancel`: Cancel a remediation at resource scope.
- `RemediationsListDeploymentsAtResource` — `POST /{resourceId}/providers/Microsoft.PolicyInsights/remediations/{remediationName}/listDeployments`: Gets all deployments for a remediation at resource scope.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-policyinsights-remediations-2018-07-01-preview-swagger/`.
