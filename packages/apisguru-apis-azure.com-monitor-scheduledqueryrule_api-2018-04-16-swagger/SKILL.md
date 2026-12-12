---
name: apisguru-apis-azure-com-monitor-scheduledqueryrule-api-201-34306
description: Call the Microsoft Insights API (version 2018-04-16, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-scheduledqueryruleapi-2018-04-16-swagger. Use when a task mentions Microsoft Insights or operations such as ScheduledQueryRulesListBySubscription, ScheduledQueryRulesListByResourceGroup, ScheduledQueryRulesGet.
---

# Microsoft Insights

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Microsoft Insights API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-scheduledqueryrule_api-2018-04-16-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-scheduledqueryrule_api-2018-04-16-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ScheduledQueryRulesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/scheduledQueryRules`: List the Log Search rules within a subscription group.
- `ScheduledQueryRulesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules`: List the Log Search rules within a resource group.
- `ScheduledQueryRulesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules/{ruleName}`: Gets an Log Search rule
- `ScheduledQueryRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules/{ruleName}`: Creates or updates an log search rule.
- `ScheduledQueryRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules/{ruleName}`: Deletes a Log Search rule
- `ScheduledQueryRulesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/scheduledQueryRules/{ruleName}`: Update log search Rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-scheduledqueryrule_api-2018-04-16-swagger/`.
