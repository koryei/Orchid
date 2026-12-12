---
name: apisguru-apis-azure-com-applicationinsights-workbooks-api-1daea
description: Call the ApplicationInsightsManagementClient API (version 2018-06-17-preview, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-workbooksapi-2018-06-17-preview-swagger. Use when a task mentions ApplicationInsightsManagementClient or operations such as WorkbooksListByResourceGroup, WorkbooksGet, WorkbooksCreateOrUpdate.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-workbooks_api-2018-06-17-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-workbooks_api-2018-06-17-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `WorkbooksListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks`: Get all Workbooks defined within a specified resource group and category.
- `WorkbooksGet` — `GET /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks/{resourceName}`: Get a single workbook by its resourceName.
- `WorkbooksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks/{resourceName}`: Create a new workbook.
- `WorkbooksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks/{resourceName}`: Delete a workbook.
- `WorkbooksUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks/{resourceName}`: Updates a workbook that has already been added.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-workbooks_api-2018-06-17-preview-swagger/`.
