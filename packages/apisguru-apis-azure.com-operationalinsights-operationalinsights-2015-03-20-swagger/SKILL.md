---
name: apisguru-apis-azure-com-operationalinsights-operationalins-2f341
description: Call the Azure Log Analytics API (version 2015-03-20, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-03-20-swagger. Use when a task mentions Azure Log Analytics or operations such as OperationsList, WorkspacesListLinkTargets, WorkspacesGetPurgeStatus.
---

# Azure Log Analytics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Log Analytics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-03-20-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-03-20-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `OperationsList` — `GET /providers/Microsoft.OperationalInsights/operations`: Lists all of the available OperationalInsights Rest API operations.
- `WorkspacesListLinkTargets` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/linkTargets`: Get a list of workspaces which the current user has administrator privileges and are not…
- `WorkspacesGetPurgeStatus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/operations/{purgeId}`: Gets status of an ongoing purge operation.
- `WorkspacesPurge` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/purge`: Purges data in an Log Analytics workspace by a set of user-defined filters.
- `WorkspacesDeleteGateways` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/gateways/{gatewayId}`: Delete a Log Analytics gateway.
- `WorkspacesListKeys` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/listKeys`: Gets the shared keys for a Log Analytics Workspace.
- `WorkspacesRegenerateSharedKeys` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/regenerateSharedKey`: Regenerates the shared keys for a Log Analytics Workspace.
- `SavedSearchesListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches`: Gets the saved searches for a given Log Analytics Workspace
- `SavedSearchesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}`: Gets the specified saved search for a given workspace.
- `SavedSearchesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}`: Creates or updates a saved search for a given workspace.
- `SavedSearchesDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/savedSearches/{savedSearchId}`: Deletes the specified saved search in a given workspace.
- `WorkspacesGetSchema` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/schema`: Gets the schema for a given workspace.
- `StorageInsightsListByWorkspace` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs`: Lists the storage insight instances within a workspace
- `StorageInsightsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}`: Gets a storage insight instance.
- `StorageInsightsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}`: Create or update a storage insight.
- `StorageInsightsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/storageInsightConfigs/{storageInsightName}`: Deletes a storageInsightsConfigs resource

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-operationalinsights-operationalinsights-2015-03-20-swagger/`.
