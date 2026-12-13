---
name: apisguru-apis-azure-com-policyinsights-policystates-2017-1-76b59
description: Call the PolicyStatesClient API (version 2017-10-17-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-policyinsights-policystates-2017-10-17-preview-swagger. Use when a task mentions PolicyStatesClient or operations such as OperationsList, PolicyStatesListQueryResultsForManagementGroup, PolicyStatesListQueryResultsForSubscription.
---

# PolicyStatesClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyStatesClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-policyinsights-policystates-2017-10-17-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-policyinsights-policystates-2017-10-17-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `OperationsList` — `GET /providers/Microsoft.PolicyInsights/operations`: Lists available operations.
- `PolicyStatesListQueryResultsForManagementGroup` — `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resources under the management group.
- `PolicyStatesListQueryResultsForSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resources under the subscription.
- `PolicyStatesListQueryResultsForResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resources under the resource group.
- `PolicyStatesListQueryResultsForResource` — `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`: Queries policy states for the resource.
- `PolicyStatesGetMetadata` — `GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata`: Gets OData metadata XML document.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-policyinsights-policystates-2017-10-17-preview-swagger/`.
