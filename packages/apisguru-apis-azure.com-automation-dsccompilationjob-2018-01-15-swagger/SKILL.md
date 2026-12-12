---
name: apisguru-apis-azure-com-automation-dsccompilationjob-2018-b17aa
description: Call the AutomationManagement API (version 2018-01-15, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-dsccompilationjob-2018-01-15-swagger. Use when a task mentions AutomationManagement or operations such as DscCompilationJobListByAutomationAccount, DscCompilationJobGet, DscCompilationJobCreate.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-dsccompilationjob-2018-01-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-dsccompilationjob-2018-01-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `DscCompilationJobListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs`: Retrieve a list of dsc compilation jobs.
- `DscCompilationJobGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{compilationJobName}`: Retrieve the Dsc configuration compilation job identified by job id.
- `DscCompilationJobCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{compilationJobName}`: Creates the Dsc compilation job of the configuration.
- `DscCompilationJobStreamListByJob` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{jobId}/streams`: Retrieve all the job streams for the compilation Job.
- `DscCompilationJobGetStream` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{jobId}/streams/{jobStreamId}`: Retrieve the job stream identified by job stream id.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-dsccompilationjob-2018-01-15-swagger/`.
