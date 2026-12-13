---
name: apisguru-apis-azure-com-alertsmanagement-smartdetectoraler-9ecda
description: Call the Azure Alerts Management Service Resource Provider API (version 2019-06-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-alertsmanagement-smartdetectoralertrulesapi-2019-06-01-swagger. Use when a task mentions Azure Alerts Management Service Resource Provider or operations such as SmartDetectorAlertRulesList, SmartDetectorAlertRulesListByResourceGroup, SmartDetectorAlertRulesGet.
---

# Azure Alerts Management Service Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Alerts Management Service Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-alertsmanagement-smartdetectoralertrulesapi-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-alertsmanagement-smartdetectoralertrulesapi-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `SmartDetectorAlertRulesList` — `GET /subscriptions/{subscriptionId}/providers/microsoft.alertsManagement/smartDetectorAlertRules`: List all the existing Smart Detector alert rules within the subscription.
- `SmartDetectorAlertRulesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules`: List all the existing Smart Detector alert rules within the subscription and resource group.
- `SmartDetectorAlertRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules/{alertRuleName}`: Get a specific Smart Detector alert rule.
- `SmartDetectorAlertRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules/{alertRuleName}`: Create or update a Smart Detector alert rule.
- `SmartDetectorAlertRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules/{alertRuleName}`: Delete an existing Smart Detector alert rule.
- `SmartDetectorAlertRulesPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules/{alertRuleName}`: Patch a specific Smart Detector alert rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-alertsmanagement-smartdetectoralertrulesapi-2019-06-01-swagger/`.
