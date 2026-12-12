---
name: apisguru-apis-azure-com-automation-sourcecontrolsyncjob-20-94ff9
description: Call the AutomationManagement API (version 2017-05-15-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-sourcecontrolsyncjob-2017-05-15-preview-swagger. Use when a task mentions AutomationManagement or operations such as SourceControlSyncJobListByAutomationAccount, SourceControlSyncJobGet, SourceControlSyncJobCreate.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-sourcecontrolsyncjob-2017-05-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-sourcecontrolsyncjob-2017-05-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `SourceControlSyncJobListByAutomationAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs`: Retrieve a list of source control sync jobs.
- `SourceControlSyncJobGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs/{sourceControlSyncJobId}`: Retrieve the source control sync job identified by job id.
- `SourceControlSyncJobCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs/{sourceControlSyncJobId}`: Creates the sync job for a source control.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-sourcecontrolsyncjob-2017-05-15-preview-swagger/`.
