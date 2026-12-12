---
name: apisguru-apis-azure-com-applicationinsights-analyticsitems-9229b
description: Call the ApplicationInsightsManagementClient API (version 2015-05-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-analyticsitemsapi-2015-05-01-swagger. Use when a task mentions ApplicationInsightsManagementClient or operations such as AnalyticsItemsList, AnalyticsItemsGet, AnalyticsItemsPut.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-analyticsitems_api-2015-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-analyticsitems_api-2015-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `AnalyticsItemsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}`: Gets a list of Analytics Items defined within an Application Insights component.
- `AnalyticsItemsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item`: Gets a specific Analytics Items defined within an Application Insights component.
- `AnalyticsItemsPut` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item`: Adds or Updates a specific Analytics Item within an Application Insights component.
- `AnalyticsItemsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item`: Deletes a specific Analytics Items defined within an Application Insights component.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-analyticsitems_api-2015-05-01-swagger/`.
