---
name: apisguru-apis-azure-com-azsadmin-plan-2015-11-01-swagger
description: Call the SubscriptionsManagementClient API (version 2015-11-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-plan-2015-11-01-swagger. Use when a task mentions SubscriptionsManagementClient or operations such as PlansListAll, PlansList, PlansGet.
---

# SubscriptionsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SubscriptionsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-plan-2015-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-plan-2015-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `PlansListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/plans`: List all plans across all subscriptions.
- `PlansList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans`: Get the list of plans under a resource group.
- `PlansGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans/{plan}`: Get the specified plan.
- `PlansCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans/{plan}`: Create or update the plan.
- `PlansDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans/{plan}`: Delete the specified plan.
- `PlansListMetricDefinitions` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans/{plan}/metricDefinitions`: Get the metric definitions of the specified plan.
- `PlansListMetrics` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans/{plan}/metrics`: Get the metrics of the specified plan.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-plan-2015-11-01-swagger/`.
