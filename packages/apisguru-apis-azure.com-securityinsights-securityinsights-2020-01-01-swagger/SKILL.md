---
name: apisguru-apis-azure-com-securityinsights-securityinsights-68ef2
description: Call the Security Insights API (version 2020-01-01, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-securityinsights-securityinsights-2020-01-01-swagger. Use when a task mentions Security Insights or operations such as OperationsList, AlertRulesList, AlertRulesGet.
---

# Security Insights

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Insights API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-securityinsights-securityinsights-2020-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-securityinsights-securityinsights-2020-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (13)

- `OperationsList` — `GET /providers/Microsoft.SecurityInsights/operations`: Lists all operations available Azure Security Insights Resource Provider.
- `AlertRulesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules`: Gets all alert rules.
- `AlertRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}`: Gets the alert rule.
- `AlertRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}`: Creates or updates the alert rule.
- `AlertRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}`: Delete the alert rule.
- `ActionsListByAlertRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions`: Gets all actions of alert rule.
- `AlertRulesGetAction` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions/{actionId}`: Gets the action of alert rule.
- `AlertRulesCreateOrUpdateAction` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions/{actionId}`: Creates or updates the action of alert rule.
- `AlertRulesDeleteAction` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules/{ruleId}/actions/{actionId}`: Delete the action of alert rule.
- `DataConnectorsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors`: Gets all data connectors.
- `DataConnectorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors/{dataConnectorId}`: Gets a data connector.
- `DataConnectorsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors/{dataConnectorId}`: Creates or updates the data connector.
- `DataConnectorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors/{dataConnectorId}`: Delete the data connector.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-securityinsights-securityinsights-2020-01-01-swagger/`.
