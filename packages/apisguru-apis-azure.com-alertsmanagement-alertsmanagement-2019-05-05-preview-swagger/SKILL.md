---
name: apisguru-apis-azure-com-alertsmanagement-alertsmanagement-8507e
description: Call the Azure Alerts Management Service Resource Provider API (version 2019-05-05-preview, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-05-05-preview-swagger. Use when a task mentions Azure Alerts Management Service Resource Provider or operations such as AlertsMetaData, OperationsList, ActionRulesListBySubscription.
---

# Azure Alerts Management Service Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Alerts Management Service Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-05-05-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-05-05-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `AlertsMetaData` — `GET /providers/Microsoft.AlertsManagement/alertsMetaData`: List alerts meta data information based on value of identifier parameter.
- `OperationsList` — `GET /providers/Microsoft.AlertsManagement/operations`: List all operations available through Azure Alerts Management Resource Provider.
- `ActionRulesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/actionRules`: Get all action rule in a given subscription
- `AlertsGetAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts`: List all existing alerts, where the results can be filtered on the basis of multiple parameters…
- `AlertsGetById` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}`: Get a specific alert.
- `AlertsChangeState` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate`: Change the state of an alert.
- `AlertsGetHistory` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history`: Get the history of an alert, which captures any monitor condition changes (Fired/Resolved) and…
- `AlertsGetSummary` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary`: Get a summarized count of your alerts grouped by various parameters (e.g.
- `SmartGroupsGetAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups`: Get all Smart Groups within a specified subscription
- `SmartGroupsGetById` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}`: Get information related to a specific Smart Group.
- `SmartGroupsChangeState` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState`: Change the state of a Smart Group.
- `SmartGroupsGetHistory` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history`: Get the history a smart group, which captures any Smart Group state changes…
- `ActionRulesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules`: Get all action rules created in a resource group
- `ActionRulesGetByName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Get action rule by name
- `ActionRulesCreateUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Create/update an action rule
- `ActionRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Delete action rule
- `ActionRulesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`: Patch action rule

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-05-05-preview-swagger/`.
