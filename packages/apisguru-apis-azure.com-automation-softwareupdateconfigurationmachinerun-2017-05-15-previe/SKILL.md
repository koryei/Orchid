---
name: apisguru-apis-azure-com-automation-softwareupdateconfigura-f3ffb
description: Call the Update Management API (version 2017-05-15-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-softwareupdateconfigurationmachinerun-2017-05-15-previe. Use when a task mentions Update Management or operations such as SoftwareUpdateConfigurationMachineRunsList, SoftwareUpdateConfigurationMachineRunsGetById.
---

# Update Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Update Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-softwareupdateconfigurationmachinerun-2017-05-15-previe/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-softwareupdateconfigurationmachinerun-2017-05-15-previe/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `SoftwareUpdateConfigurationMachineRunsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns`: Return list of software update configuration machine runs
- `SoftwareUpdateConfigurationMachineRunsGetById` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns/{softwareUpdateConfigurationMachineRunId}`: Get a single software update configuration machine run by Id.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-softwareupdateconfigurationmachinerun-2017-05-15-previe/`.
