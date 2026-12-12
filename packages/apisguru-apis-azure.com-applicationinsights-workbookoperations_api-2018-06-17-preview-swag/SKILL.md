---
name: apisguru-apis-azure-com-applicationinsights-workbookoperat-4f0d9
description: Call the WorkbookClient API (version 2018-06-17-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-workbookoperationsapi-2018-06-17-preview-swag. Use when a task mentions WorkbookClient or operations such as OperationsList.
---

# WorkbookClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WorkbookClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-workbookoperations_api-2018-06-17-preview-swag/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-workbookoperations_api-2018-06-17-preview-swag/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `OperationsList` — `GET /providers/Microsoft.Insights/operations`: Lists all of the available insights REST API operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-workbookoperations_api-2018-06-17-preview-swag/`.
