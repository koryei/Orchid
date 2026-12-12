---
name: apisguru-apis-azure-com-monitor-alertrules-api-2016-03-01-ee25c
description: Call the MonitorManagementClient API (version 2016-03-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-alertrulesapi-2016-03-01-swagger. Use when a task mentions MonitorManagementClient or operations such as AlertRulesListBySubscription, AlertRulesListByResourceGroup, AlertRulesGet.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-alertrules_api-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-alertrules_api-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `AlertRulesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/alertrules`: List the alert rules within a subscription.
- `AlertRulesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules`: List the alert rules within a resource group.
- `AlertRulesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}`: Gets an alert rule
- `AlertRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}`: Creates or updates an alert rule.
- `AlertRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}`: Deletes an alert rule
- `AlertRulesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules/{ruleName}`: Updates an existing AlertRuleResource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-alertrules_api-2016-03-01-swagger/`.
