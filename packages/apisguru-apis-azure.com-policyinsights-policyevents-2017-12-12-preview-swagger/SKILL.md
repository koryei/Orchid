---
name: apisguru-apis-azure-com-policyinsights-policyevents-2017-1-a1a15
description: Call the PolicyEventsClient API (version 2017-12-12-preview, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-policyinsights-policyevents-2017-12-12-preview-swagger. Use when a task mentions PolicyEventsClient or operations such as PolicyEventsListQueryResultsForManagementGroup, PolicyEventsListQueryResultsForSubscription, PolicyEventsListQueryResultsForSubscriptionLevelPolicyAssignment.
---

# PolicyEventsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyEventsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-policyinsights-policyevents-2017-12-12-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-policyinsights-policyevents-2017-12-12-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `PolicyEventsListQueryResultsForManagementGroup` — `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the resources under the management group.
- `PolicyEventsListQueryResultsForSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the resources under the subscription.
- `PolicyEventsListQueryResultsForSubscriptionLevelPolicyAssignment` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the subscription level policy assignment.
- `PolicyEventsListQueryResultsForPolicyDefinition` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the subscription level policy definition.
- `PolicyEventsListQueryResultsForPolicySetDefinition` — `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the subscription level policy set definition.
- `PolicyEventsListQueryResultsForResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the resources under the resource group.
- `PolicyEventsListQueryResultsForResourceGroupLevelPolicyAssignment` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the resource group level policy assignment.
- `PolicyEventsListQueryResultsForResource` — `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`: Queries policy events for the resource.
- `PolicyEventsGetMetadata` — `GET /{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata`: Gets OData metadata XML document.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-policyinsights-policyevents-2017-12-12-preview-swagger/`.
