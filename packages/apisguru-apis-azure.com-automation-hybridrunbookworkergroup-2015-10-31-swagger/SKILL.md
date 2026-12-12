---
name: apisguru-apis-azure-com-automation-hybridrunbookworkergrou-a4b10
description: Call the AutomationManagement API (version 2015-10-31, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-hybridrunbookworkergroup-2015-10-31-swagger. Use when a task mentions AutomationManagement or operations such as HybridRunbookWorkerGroupListByAutomationAccount, HybridRunbookWorkerGroupGet, HybridRunbookWorkerGroupDelete.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-hybridrunbookworkergroup-2015-10-31-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-hybridrunbookworkergroup-2015-10-31-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `HybridRunbookWorkerGroupListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/hybridRunbookWorkerGroups`: Retrieve a list of hybrid runbook worker groups.
- `HybridRunbookWorkerGroupGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/hybridRunbookWorkerGroups/{hybridRunbookWorkerGroupName}`: Retrieve a hybrid runbook worker group.
- `HybridRunbookWorkerGroupDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/hybridRunbookWorkerGroups/{hybridRunbookWorkerGroupName}`: Delete a hybrid runbook worker group.
- `HybridRunbookWorkerGroupUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/hybridRunbookWorkerGroups/{hybridRunbookWorkerGroupName}`: Update a hybrid runbook worker group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-hybridrunbookworkergroup-2015-10-31-swagger/`.
