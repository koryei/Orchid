---
name: apisguru-apis-azure-com-automation-python2package-2018-06-e08d7
description: Call the AutomationManagement API (version 2018-06-30, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-python2package-2018-06-30-swagger. Use when a task mentions AutomationManagement or operations such as Python2PackageListByAutomationAccount, Python2PackageGet, Python2PackageCreateOrUpdate.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-python2package-2018-06-30-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-python2package-2018-06-30-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `Python2PackageListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages`: Retrieve a list of python 2 packages.
- `Python2PackageGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}`: Retrieve the python 2 package identified by package name.
- `Python2PackageCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}`: Create or Update the python 2 package identified by package name.
- `Python2PackageDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}`: Delete the python 2 package by name.
- `Python2PackageUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages/{packageName}`: Update the python 2 package identified by package name.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-python2package-2018-06-30-swagger/`.
