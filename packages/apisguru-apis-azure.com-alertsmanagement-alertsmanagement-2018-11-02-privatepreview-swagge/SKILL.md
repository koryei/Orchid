---
name: apisguru-apis-azure-com-alertsmanagement-alertsmanagement-0f3e8
description: Call the Azure Alerts Management Service Resource Provider API (version 2018-11-02-privatepreview, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-11-02-privatepreview-swagge. Use when a task mentions Azure Alerts Management Service Resource Provider or operations such as OperationsList, ActionRulesGetAllSubscription, AlertsGetAll.
---

# Azure Alerts Management Service Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Alerts Management Service Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-11-02-privatepreview-swagge/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-11-02-privatepreview-swagge/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `OperationsList` — `GET /providers/Microsoft.AlertsManagement/operations`: List all operations available through Azure Alerts Management Resource Provider.
- `ActionRulesGetAllSubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/actionRules`: Get all action rule in a given subscription
- `AlertsGetAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts`: List all the existing alerts, where the results can be selective by passing multiple filter…
- `AlertsGetById` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}`: Get a specific alert.
- `AlertsChangeState` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate`: Change the state of the alert.
- `AlertsGetHistory` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history`: Get the history of the changes of an alert.
- `AlertsGetSummary` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary`: Summary of alerts with the count each severity.
- `SmartGroupsGetAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups`: Get all smartGroups within the subscription
- `SmartGroupsGetById` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}`: Get information of smart alerts group.
- `SmartGroupsChangeState` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState`: Change the state from unresolved to resolved and all the alerts within the smart group will also…
- `SmartGroupsGetHistory` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history`: Get the history of the changes of smart group.
- `ActionRulesGetAllResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules`: Get all action rules created in a resource group
- `ActionRulesGetByName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Get action rule by name
- `ActionRulesCreateUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Create/update an action rule
- `ActionRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Delete action rule
- `ActionRulesPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Patch action rule

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-11-02-privatepreview-swagge/`.
