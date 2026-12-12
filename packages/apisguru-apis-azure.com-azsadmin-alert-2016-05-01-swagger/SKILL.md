---
name: apisguru-apis-azure-com-azsadmin-alert-2016-05-01-swagger
description: Call the InfrastructureInsightsManagementClient API (version 2016-05-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-alert-2016-05-01-swagger. Use when a task mentions InfrastructureInsightsManagementClient or operations such as AlertsList, AlertsGet, AlertsClose.
---

# InfrastructureInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the InfrastructureInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-alert-2016-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-alert-2016-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `AlertsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts`: Returns the list of all alerts in a given region.
- `AlertsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts/{alertName}`: Returns the requested an alert.
- `AlertsClose` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts/{alertName}`: Closes the given alert.
- `AlertsRepair` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts/{alertName}/repair`: Repairs an alert.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-alert-2016-05-01-swagger/`.
