---
name: apisguru-apis-azure-com-automation-softwareupdateconfigura-a37ce
description: Call the Update Management API (version 2017-05-15-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-softwareupdateconfigurationrun-2017-05-15-preview-swagg. Use when a task mentions Update Management or operations such as SoftwareUpdateConfigurationRunsList, SoftwareUpdateConfigurationRunsGetById.
---

# Update Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Update Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-softwareupdateconfigurationrun-2017-05-15-preview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-softwareupdateconfigurationrun-2017-05-15-preview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `SoftwareUpdateConfigurationRunsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationRuns`: Return list of software update configuration runs
- `SoftwareUpdateConfigurationRunsGetById` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationRuns/{softwareUpdateConfigurationRunId}`: Get a single software update configuration Run by Id.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-softwareupdateconfigurationrun-2017-05-15-preview-swagg/`.
