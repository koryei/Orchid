---
name: apisguru-apis-azure-com-policyinsights-policystates-2017-1-c423c
description: Call the PolicyStatesClient API (version 2017-12-12-preview, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-policyinsights-policystates-2017-12-12-preview-swagger. Use when a task mentions PolicyStatesClient or operations such as OperationsList, PolicyStatesListQueryResultsForManagementGroup, PolicyStatesSummarizeForManagementGroup.
---

# PolicyStatesClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyStatesClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-policyinsights-policystates-2017-12-12-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-policyinsights-policystates-2017-12-12-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `OperationsList` — `GET /providers/Microsoft.PolicyInsights/operations`: Lists available operations.
- `PolicyStatesListQueryResultsForManagementGroup` — `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resources under the management group.
- `PolicyStatesSummarizeForManagementGroup` — `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the resources under the management group.
- `PolicyStatesListQueryResultsForSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resources under the subscription.
- `PolicyStatesSummarizeForSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the resources under the subscription.
- `PolicyStatesListQueryResultsForSubscriptionLevelPolicyAssignment` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the subscription level policy assignment.
- `PolicyStatesSummarizeForSubscriptionLevelPolicyAssignment` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the subscription level policy assignment.
- `PolicyStatesListQueryResultsForPolicyDefinition` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the subscription level policy definition.
- `PolicyStatesSummarizeForPolicyDefinition` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the subscription level policy definition.
- `PolicyStatesListQueryResultsForPolicySetDefinition` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the subscription level policy set definition.
- `PolicyStatesSummarizeForPolicySetDefinition` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the subscription level policy set definition.
- `PolicyStatesListQueryResultsForResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resources under the resource group.
- `PolicyStatesSummarizeForResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the resources under the resource group.
- `PolicyStatesListQueryResultsForResourceGroupLevelPolicyAssignment` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resource group level policy assignment.
- `PolicyStatesSummarizeForResourceGroupLevelPolicyAssignment` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the resource group level policy assignment.
- `PolicyStatesListQueryResultsForResource` — `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resource.
- `PolicyStatesSummarizeForResource` — `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`: Summarizes policy states for the resource.
- `PolicyStatesGetMetadata` — `GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata`: Gets OData metadata XML document.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-policyinsights-policystates-2017-12-12-preview-swagger/`.
