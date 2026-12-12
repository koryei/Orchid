---
name: apisguru-apis-azure-com-automation-account-2015-10-31-swagger
description: Call the AutomationManagement API (version 2015-10-31, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-account-2015-10-31-swagger. Use when a task mentions AutomationManagement or operations such as OperationsList, AutomationAccountList, AutomationAccountListByResourceGroup.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-account-2015-10-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-account-2015-10-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `OperationsList` — `GET /providers/Microsoft.Automation/operations`: Lists all of the available Automation REST API operations.
- `AutomationAccountList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Automation/automationAccounts`: Lists the Automation Accounts within an Azure subscription.
- `AutomationAccountListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts`: Retrieve a list of accounts within a given resource group.
- `AutomationAccountGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}`: Get information about an Automation Account.
- `AutomationAccountCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}`: Create or update automation account.
- `AutomationAccountDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}`: Delete an automation account.
- `AutomationAccountUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}`: Update an automation account.
- `KeysListByAutomationAccount` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/listKeys`: Retrieve the automation keys for an account.
- `StatisticsListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/statistics`: Retrieve the statistics for the account.
- `UsagesListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/usages`: Retrieve the usage for the account id.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-account-2015-10-31-swagger/`.
