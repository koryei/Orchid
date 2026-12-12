---
name: apisguru-apis-azure-com-automation-connection-2015-10-31-swagger
description: Call the AutomationManagement API (version 2015-10-31, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-connection-2015-10-31-swagger. Use when a task mentions AutomationManagement or operations such as ConnectionListByAutomationAccount, ConnectionGet, ConnectionCreateOrUpdate.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-connection-2015-10-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-connection-2015-10-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ConnectionListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections`: Retrieve a list of connections.
- `ConnectionGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}`: Retrieve the connection identified by connection name.
- `ConnectionCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}`: Create or update a connection.
- `ConnectionDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}`: Delete the connection.
- `ConnectionUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/connections/{connectionName}`: Update a connection.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-connection-2015-10-31-swagger/`.
