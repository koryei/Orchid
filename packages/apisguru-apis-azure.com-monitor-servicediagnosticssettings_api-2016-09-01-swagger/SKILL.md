---
name: apisguru-apis-azure-com-monitor-servicediagnosticssettings-56018
description: Call the MonitorManagementClient API (version 2016-09-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-servicediagnosticssettingsapi-2016-09-01-swagger. Use when a task mentions MonitorManagementClient or operations such as ServiceDiagnosticSettingsGet, ServiceDiagnosticSettingsCreateOrUpdate, ServiceDiagnosticSettingsUpdate.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-servicediagnosticssettings_api-2016-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-servicediagnosticssettings_api-2016-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ServiceDiagnosticSettingsGet` — `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service`: Gets the active diagnostic settings for the specified resource.
- `ServiceDiagnosticSettingsCreateOrUpdate` — `PUT /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service`: Create or update new diagnostic settings for the specified resource.
- `ServiceDiagnosticSettingsUpdate` — `PATCH /{resourceUri}/providers/microsoft.insights/diagnosticSettings/service`: Updates an existing ServiceDiagnosticSettingsResource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-servicediagnosticssettings_api-2016-09-01-swagger/`.
