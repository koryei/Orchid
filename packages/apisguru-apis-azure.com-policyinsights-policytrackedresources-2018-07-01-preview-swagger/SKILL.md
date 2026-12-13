---
name: apisguru-apis-azure-com-policyinsights-policytrackedresour-f4e79
description: Call the PolicyTrackedResourcesClient API (version 2018-07-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-policyinsights-policytrackedresources-2018-07-01-preview-swagger. Use when a task mentions PolicyTrackedResourcesClient or operations such as PolicyTrackedResourcesListQueryResultsForManagementGroup, PolicyTrackedResourcesListQueryResultsForSubscription, PolicyTrackedResourcesListQueryResultsForResourceGroup.
---

# PolicyTrackedResourcesClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyTrackedResourcesClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-policyinsights-policytrackedresources-2018-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-policyinsights-policytrackedresources-2018-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `PolicyTrackedResourcesListQueryResultsForManagementGroup` — `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`: Queries policy tracked resources under the management group.
- `PolicyTrackedResourcesListQueryResultsForSubscription` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`: Queries policy tracked resources under the subscription.
- `PolicyTrackedResourcesListQueryResultsForResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`: Queries policy tracked resources under the resource group.
- `PolicyTrackedResourcesListQueryResultsForResource` — `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`: Queries policy tracked resources under the resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-policyinsights-policytrackedresources-2018-07-01-preview-swagger/`.
