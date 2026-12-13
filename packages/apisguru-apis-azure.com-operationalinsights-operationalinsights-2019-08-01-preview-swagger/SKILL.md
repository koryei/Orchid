---
name: apisguru-apis-azure-com-operationalinsights-operationalins-97940
description: Call the Azure Log Analytics API (version 2019-08-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-operationalinsights-operationalinsights-2019-08-01-preview-swagger. Use when a task mentions Azure Log Analytics or operations such as DataExportListByWorkspace, DataExportGet, DataExportCreateOrUpdate.
---

# Azure Log Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Log Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2019-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2019-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `DataExportListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataExports`: Lists the data export instances within a workspace.
- `DataExportGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataExports/{dataExportName}`: Gets a data export instance.
- `DataExportCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataExports/{dataExportName}`: Create or update a data export.
- `DataExportDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataExports/{dataExportName}`: Deletes the specified data export in a given workspace..

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2019-08-01-preview-swagger/`.
