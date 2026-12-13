---
name: apisguru-apis-azure-com-security-alerts-2015-06-01-preview-750cb
description: Call the Security Center API (version 2015-06-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-alerts-2015-06-01-preview-swagger. Use when a task mentions Security Center or operations such as AlertsList, AlertsListSubscriptionLevelAlertsByRegion, AlertsGetSubscriptionLevelAlert.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-alerts-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-alerts-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `AlertsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts`: List all the alerts that are associated with the subscription
- `AlertsListSubscriptionLevelAlertsByRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts`: List all the alerts that are associated with the subscription that are stored in a specific location
- `AlertsGetSubscriptionLevelAlert` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`: Get an alert that is associated with a subscription
- `AlertsUpdateSubscriptionLevelAlertStateToDismiss` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss`: Update the alert's state
- `AlertsUpdateSubscriptionLevelAlertStateToReactivate` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate`: Update the alert's state
- `AlertsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts`: List all the alerts that are associated with the resource group
- `AlertsListResourceGroupLevelAlertsByRegion` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts`: List all the alerts that are associated with the resource group that are stored in a specific…
- `AlertsGetResourceGroupLevelAlerts` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`: Get an alert that is associated a resource group or a resource in a resource group
- `AlertsUpdateResourceGroupLevelAlertStateToDismiss` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss`: Update the alert's state
- `AlertsUpdateResourceGroupLevelAlertStateToReactivate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate`: Update the alert's state

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-alerts-2015-06-01-preview-swagger/`.
