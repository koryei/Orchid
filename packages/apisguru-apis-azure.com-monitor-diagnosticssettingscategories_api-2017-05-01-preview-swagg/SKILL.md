---
name: apisguru-apis-azure-com-monitor-diagnosticssettingscategor-47661
description: Call the MonitorManagementClient API (version 2017-05-01-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-diagnosticssettingscategoriesapi-2017-05-01-preview-swagg. Use when a task mentions MonitorManagementClient or operations such as DiagnosticSettingsCategoryList, DiagnosticSettingsCategoryGet.
---

# MonitorManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MonitorManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-diagnosticssettingscategories_api-2017-05-01-preview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-diagnosticssettingscategories_api-2017-05-01-preview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `DiagnosticSettingsCategoryList` — `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories`: Lists the diagnostic settings categories for the specified resource.
- `DiagnosticSettingsCategoryGet` — `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories/{name}`: Gets the diagnostic settings category for the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-diagnosticssettingscategories_api-2017-05-01-preview-swagg/`.
