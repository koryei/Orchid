---
name: apisguru-apis-azure-com-monitor-guestdiagnosticsettings-ap-f1f50
description: Call the Guest Diagnostic Settings API (version 2018-06-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-guestdiagnosticsettingsapi-2018-06-01-preview-swagger. Use when a task mentions Guest Diagnostic Settings or operations such as guestDiagnosticsSettingsList, guestDiagnosticsSettingsListByResourceGroup, guestDiagnosticsSettingsGet.
---

# Guest Diagnostic Settings

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Guest Diagnostic Settings API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-guestdiagnosticsettings_api-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-guestdiagnosticsettings_api-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `guestDiagnosticsSettingsList` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/guestDiagnosticSettings`: Get a list of all guest diagnostic settings in a subscription.
- `guestDiagnosticsSettingsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings`: Get a list of all guest diagnostic settings in a resource group.
- `guestDiagnosticsSettingsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings/{diagnosticSettingsName}`: Gets guest diagnostics settings.
- `guestDiagnosticsSettingsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings/{diagnosticSettingsName}`: Creates or updates guest diagnostics settings.
- `guestDiagnosticsSettingsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings/{diagnosticSettingsName}`: Delete guest diagnostics settings.
- `guestDiagnosticsSettingsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/guestDiagnosticSettings/{diagnosticSettingsName}`: Updates guest diagnostics settings.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-guestdiagnosticsettings_api-2018-06-01-preview-swagger/`.
