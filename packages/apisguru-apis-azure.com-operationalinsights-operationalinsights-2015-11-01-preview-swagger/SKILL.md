---
name: apisguru-apis-azure-com-operationalinsights-operationalins-da707
description: Call the Azure Log Analytics API (version 2015-11-01-preview, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-11-01-preview-swagger. Use when a task mentions Azure Log Analytics or operations such as OperationsList, WorkspacesList, WorkspacesListByResourceGroup.
---

# Azure Log Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Log Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (21)

- `OperationsList` — `GET /providers/Microsoft.OperationalInsights/operations`: Lists all of the available OperationalInsights Rest API operations.
- `WorkspacesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/workspaces`: Gets the workspaces in a subscription.
- `WorkspacesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces`: Gets workspaces in a resource group.
- `WorkspacesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}`: Gets a workspace instance.
- `WorkspacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}`: Create or update a workspace.
- `WorkspacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}`: Deletes a workspace instance.
- `WorkspacesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}`: Updates a workspace.
- `DataSourcesListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources`: Gets the first page of data source instances in a workspace with the link to the next page.
- `DataSourcesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources/{dataSourceName}`: Gets a datasource instance.
- `DataSourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources/{dataSourceName}`: Create or update a data source.
- `DataSourcesDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources/{dataSourceName}`: Deletes a data source instance.
- `WorkspacesListIntelligencePacks` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/intelligencePacks`: Lists all the intelligence packs possible and whether they are enabled or disabled for a given…
- `WorkspacesDisableIntelligencePack` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/intelligencePacks/{intelligencePackName}/Disable`: Disables an intelligence pack for a given workspace.
- `WorkspacesEnableIntelligencePack` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/intelligencePacks/{intelligencePackName}/Enable`: Enables an intelligence pack for a given workspace.
- `LinkedServicesListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices`: Gets the linked services instances in a workspace.
- `LinkedServicesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices/{linkedServiceName}`: Gets a linked service instance.
- `LinkedServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices/{linkedServiceName}`: Create or update a linked service.
- `LinkedServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices/{linkedServiceName}`: Deletes a linked service instance.
- `WorkspacesListManagementGroups` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/managementGroups`: Gets a list of management groups connected to a workspace.
- `WorkspacesGetSharedKeys` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/sharedKeys`: Gets the shared keys for a workspace.
- `WorkspacesListUsages` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/usages`: Gets a list of usage metrics for a workspace.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-11-01-preview-swagger/`.
