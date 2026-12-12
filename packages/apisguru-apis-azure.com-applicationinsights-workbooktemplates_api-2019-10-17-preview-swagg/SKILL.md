---
name: apisguru-apis-azure-com-applicationinsights-workbooktempla-3bfb7
description: Call the ApplicationInsightsManagementClient API (version 2019-10-17-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-workbooktemplatesapi-2019-10-17-preview-swagg. Use when a task mentions ApplicationInsightsManagementClient or operations such as WorkbookTemplatesListByResourceGroup, WorkbookTemplatesGet, WorkbookTemplatesCreateOrUpdate.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-workbooktemplates_api-2019-10-17-preview-swagg/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-workbooktemplates_api-2019-10-17-preview-swagg/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `WorkbookTemplatesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates`: Get all Workbook templates defined within a specified resource group.
- `WorkbookTemplatesGet` — `GET /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}`: Get a single workbook template by its resourceName.
- `WorkbookTemplatesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}`: Create a new workbook template.
- `WorkbookTemplatesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}`: Delete a workbook template.
- `WorkbookTemplatesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates/{resourceName}`: Updates a workbook template that has already been added.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-workbooktemplates_api-2019-10-17-preview-swagg/`.
