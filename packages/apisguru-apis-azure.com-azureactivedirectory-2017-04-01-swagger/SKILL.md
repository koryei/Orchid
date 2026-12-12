---
name: apisguru-apis-azure-com-azureactivedirectory-2017-04-01-swagger
description: Call the azureactivedirectory API (version 2017-04-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azureactivedirectory-2017-04-01-swagger. Use when a task mentions azureactivedirectory or operations such as DiagnosticSettingsList, DiagnosticSettingsGet, DiagnosticSettingsCreateOrUpdate.
---

# azureactivedirectory

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the azureactivedirectory API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azureactivedirectory-2017-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azureactivedirectory-2017-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `DiagnosticSettingsList` — `GET /providers/microsoft.aadiam/diagnosticSettings`: Gets the active diagnostic settings list for AadIam.
- `DiagnosticSettingsGet` — `GET /providers/microsoft.aadiam/diagnosticSettings/{name}`: Gets the active diagnostic setting for AadIam.
- `DiagnosticSettingsCreateOrUpdate` — `PUT /providers/microsoft.aadiam/diagnosticSettings/{name}`: Creates or updates diagnostic settings for AadIam.
- `DiagnosticSettingsDelete` — `DELETE /providers/microsoft.aadiam/diagnosticSettings/{name}`: Deletes existing diagnostic setting for AadIam.
- `DiagnosticSettingsCategoryList` — `GET /providers/microsoft.aadiam/diagnosticSettingsCategories`: Lists the diagnostic settings categories for AadIam.
- `OperationsList` — `GET /providers/microsoft.aadiam/operations`: Operation to return the list of available operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azureactivedirectory-2017-04-01-swagger/`.
