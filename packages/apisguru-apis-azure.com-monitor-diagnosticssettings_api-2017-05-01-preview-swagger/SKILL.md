---
name: apisguru-apis-azure-com-monitor-diagnosticssettings-api-20-a59de
description: Call the MonitorManagementClient API (version 2017-05-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-diagnosticssettingsapi-2017-05-01-preview-swagger. Use when a task mentions MonitorManagementClient or operations such as DiagnosticSettingsList, DiagnosticSettingsGet, DiagnosticSettingsCreateOrUpdate.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-diagnosticssettings_api-2017-05-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-diagnosticssettings_api-2017-05-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DiagnosticSettingsList` — `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettings`: Gets the active diagnostic settings list for the specified resource.
- `DiagnosticSettingsGet` — `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}`: Gets the active diagnostic settings for the specified resource.
- `DiagnosticSettingsCreateOrUpdate` — `PUT /{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}`: Creates or updates diagnostic settings for the specified resource.
- `DiagnosticSettingsDelete` — `DELETE /{resourceUri}/providers/microsoft.insights/diagnosticSettings/{name}`: Deletes existing diagnostic settings for the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-diagnosticssettings_api-2017-05-01-preview-swagger/`.
