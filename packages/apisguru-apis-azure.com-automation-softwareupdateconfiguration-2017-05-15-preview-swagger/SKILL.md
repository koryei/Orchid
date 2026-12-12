---
name: apisguru-apis-azure-com-automation-softwareupdateconfigura-df102
description: Call the Update Management API (version 2017-05-15-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-automation-softwareupdateconfiguration-2017-05-15-preview-swagger. Use when a task mentions Update Management or operations such as SoftwareUpdateConfigurationsList, SoftwareUpdateConfigurationsGetByName, SoftwareUpdateConfigurationsCreate.
---

# Update Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Update Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-automation-softwareupdateconfiguration-2017-05-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-automation-softwareupdateconfiguration-2017-05-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `SoftwareUpdateConfigurationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurations`: Get all software update configurations for the account.
- `SoftwareUpdateConfigurationsGetByName` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurations/{softwareUpdateConfigurationName}`: Get a single software update configuration by name.
- `SoftwareUpdateConfigurationsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurations/{softwareUpdateConfigurationName}`: Create a new software update configuration with the name given in the URI.
- `SoftwareUpdateConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurations/{softwareUpdateConfigurationName}`: delete a specific software update configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-automation-softwareupdateconfiguration-2017-05-15-preview-swagger/`.
