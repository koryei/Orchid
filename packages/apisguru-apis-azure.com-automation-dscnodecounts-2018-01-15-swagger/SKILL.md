---
name: apisguru-apis-azure-com-automation-dscnodecounts-2018-01-1-fc3c3
description: Call the AutomationManagement API (version 2018-01-15, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-dscnodecounts-2018-01-15-swagger. Use when a task mentions AutomationManagement or operations such as NodeCountInformationGet.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-dscnodecounts-2018-01-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-dscnodecounts-2018-01-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `NodeCountInformationGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodecounts/{countType}`: Retrieve counts for Dsc Nodes.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-dscnodecounts-2018-01-15-swagger/`.
