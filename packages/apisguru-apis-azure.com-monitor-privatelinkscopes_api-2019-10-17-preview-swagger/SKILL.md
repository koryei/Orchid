---
name: apisguru-apis-azure-com-monitor-privatelinkscopes-api-2019-2156e
description: Call the Azure Monitor Private Link Scopes API (version 2019-10-17-preview, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-privatelinkscopesapi-2019-10-17-preview-swagger. Use when a task mentions Azure Monitor Private Link Scopes or operations such as PrivateLinkScopesList, PrivateEndpointConnectionsListByPrivateLinkScope, PrivateEndpointConnectionsGet.
---

# Azure Monitor Private Link Scopes

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Monitor Private Link Scopes API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-privatelinkscopes_api-2019-10-17-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-privatelinkscopes_api-2019-10-17-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `PrivateLinkScopesList` — `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/privateLinkScopes`: Gets a list of all Azure Monitor PrivateLinkScopes within a subscription.
- `PrivateEndpointConnectionsListByPrivateLinkScope` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections`: Gets all private endpoint connections on a private link scope.
- `PrivateEndpointConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}`: Gets a private endpoint connection.
- `PrivateEndpointConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}`: Approve or reject a private endpoint connection with a given name.
- `PrivateEndpointConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateEndpointConnections/{privateEndpointConnectionName}`: Deletes a private endpoint connection with a given name.
- `PrivateLinkResourcesListByPrivateLinkScope` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateLinkResources`: Gets the private link resources that need to be created for a Azure Monitor PrivateLinkScope.
- `PrivateLinkResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/privateLinkResources/{groupName}`: Gets the private link resources that need to be created for a Azure Monitor PrivateLinkScope.
- `PrivateLinkScopedResourcesListByPrivateLinkScope` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources`: Gets all private endpoint connections on a private link scope.
- `PrivateLinkScopedResourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}`: Gets a scoped resource in a private link scope.
- `PrivateLinkScopedResourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}`: Approve or reject a private endpoint connection with a given name.
- `PrivateLinkScopedResourcesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/privateLinkScopes/{scopeName}/scopedResources/{name}`: Deletes a private endpoint connection with a given name.
- `PrivateLinkScopesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes`: Gets a list of Azure Monitor PrivateLinkScopes within a resource group.
- `PrivateLinkScopesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`: Returns a Azure Monitor PrivateLinkScope.
- `PrivateLinkScopesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`: Creates (or updates) a Azure Monitor PrivateLinkScope.
- `PrivateLinkScopesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`: Deletes a Azure Monitor PrivateLinkScope.
- `PrivateLinkScopesUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/privateLinkScopes/{scopeName}`: Updates an existing PrivateLinkScope's tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-privatelinkscopes_api-2019-10-17-preview-swagger/`.
