---
name: apisguru-apis-azure-com-automation-sourcecontrolsyncjobstr-8b35e
description: Call the AutomationManagement API (version 2017-05-15-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-sourcecontrolsyncjobstreams-2017-05-15-preview-swagger. Use when a task mentions AutomationManagement or operations such as SourceControlSyncJobStreamsListBySyncJob, SourceControlSyncJobStreamsGet.
---

# AutomationManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AutomationManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-sourcecontrolsyncjobstreams-2017-05-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-sourcecontrolsyncjobstreams-2017-05-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `SourceControlSyncJobStreamsListBySyncJob` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs/{sourceControlSyncJobId}/streams`: Retrieve a list of sync job streams identified by sync job id.
- `SourceControlSyncJobStreamsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs/{sourceControlSyncJobId}/streams/{streamId}`: Retrieve a sync job stream identified by stream id.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-sourcecontrolsyncjobstreams-2017-05-15-preview-swagger/`.
