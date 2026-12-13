---
name: apisguru-apis-azure-com-portal-2018-10-01-preview-swagger
description: Call the portal API (version 2018-10-01-preview, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-portal-2018-10-01-preview-swagger. Use when a task mentions portal or operations such as OperationsList, DashboardsListBySubscription, DashboardsListByResourceGroup.
---

# portal

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the portal API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-portal-2018-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-portal-2018-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.Portal/operations`: The Microsoft Portal operations API.
- `DashboardsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Portal/dashboards`: Gets all the dashboards within a subscription.
- `DashboardsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards`: Gets all the Dashboards within a resource group.
- `DashboardsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}`: Gets the Dashboard.
- `DashboardsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}`: Creates or updates a Dashboard.
- `DashboardsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}`: Deletes the Dashboard.
- `DashboardsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}`: Updates an existing Dashboard.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-portal-2018-10-01-preview-swagger/`.
