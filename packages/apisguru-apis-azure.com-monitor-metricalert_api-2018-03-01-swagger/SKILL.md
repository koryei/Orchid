---
name: apisguru-apis-azure-com-monitor-metricalert-api-2018-03-01-7f998
description: Call the MonitorManagementClient API (version 2018-03-01, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-metricalertapi-2018-03-01-swagger. Use when a task mentions MonitorManagementClient or operations such as MetricAlertsListBySubscription, MetricAlertsListByResourceGroup, MetricAlertsGet.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-metricalert_api-2018-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-metricalert_api-2018-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `MetricAlertsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/metricAlerts`: Retrieve alert rule definitions in a subscription.
- `MetricAlertsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts`: Retrieve alert rule definitions in a resource group.
- `MetricAlertsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts/{ruleName}`: Retrieve an alert rule definition.
- `MetricAlertsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts/{ruleName}`: Create or update an metric alert definition.
- `MetricAlertsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts/{ruleName}`: Delete an alert rule definition.
- `MetricAlertsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts/{ruleName}`: Update an metric alert definition.
- `MetricAlertsStatusList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts/{ruleName}/status`: Retrieve an alert rule status.
- `MetricAlertsStatusListByName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts/{ruleName}/status/{statusName}`: Retrieve an alert rule status.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-metricalert_api-2018-03-01-swagger/`.
