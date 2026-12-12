---
name: apisguru-apis-azure-com-monitor-activitylogalerts-api-2017-a1e85
description: Call the Azure Activity Log Alerts API (version 2017-03-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-activitylogalertsapi-2017-03-01-preview-swagger. Use when a task mentions Azure Activity Log Alerts or operations such as ActivityLogAlertsListBySubscriptionId, ActivityLogAlertsListByResourceGroup, ActivityLogAlertsGet.
---

# Azure Activity Log Alerts

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Activity Log Alerts API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-activitylogalerts_api-2017-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-activitylogalerts_api-2017-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ActivityLogAlertsListBySubscriptionId` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/activityLogAlerts`: Get a list of all activity log alerts in a subscription.
- `ActivityLogAlertsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts`: Get a list of all activity log alerts in a resource group.
- `ActivityLogAlertsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}`: Get an activity log alert.
- `ActivityLogAlertsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}`: Create a new activity log alert or update an existing one.
- `ActivityLogAlertsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}`: Delete an activity log alert.
- `ActivityLogAlertsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}`: Updates an existing ActivityLogAlertResource's tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-activitylogalerts_api-2017-03-01-preview-swagger/`.
