---
name: apisguru-apis-azure-com-automation-dscnodeconfiguration-20-cf9dc
description: Call the AutomationManagement API (version 2015-10-31, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-dscnodeconfiguration-2015-10-31-swagger. Use when a task mentions AutomationManagement or operations such as DscNodeConfigurationListByAutomationAccount, DscNodeConfigurationGet, DscNodeConfigurationCreateOrUpdate.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-dscnodeconfiguration-2015-10-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-dscnodeconfiguration-2015-10-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DscNodeConfigurationListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations`: Retrieve a list of dsc node configurations.
- `DscNodeConfigurationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations/{nodeConfigurationName}`: Retrieve the Dsc node configurations by node configuration.
- `DscNodeConfigurationCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations/{nodeConfigurationName}`: Create the node configuration identified by node configuration name.
- `DscNodeConfigurationDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations/{nodeConfigurationName}`: Delete the Dsc node configurations by node configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-dscnodeconfiguration-2015-10-31-swagger/`.
