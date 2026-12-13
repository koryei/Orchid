---
name: apisguru-apis-azure-com-search-2019-10-01-preview-swagger
description: Call the SearchManagementClient API (version 2019-10-01-preview, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-search-2019-10-01-preview-swagger. Use when a task mentions SearchManagementClient or operations such as OperationsList, ServicesCheckNameAvailability, ServicesListBySubscription.
---

# SearchManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SearchManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-search-2019-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-search-2019-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (16)

- `OperationsList` — `GET /providers/Microsoft.Search/operations`: Lists all of the available REST API operations of the Microsoft.Search provider.
- `ServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability`: Checks whether or not the given Search service name is available for use.
- `ServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Search/searchServices`: Gets a list of all Search services in the given subscription.
- `ServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices`: Gets a list of all Search services in the given resource group.
- `ServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}`: Gets the Search service with the given name in the given resource group.
- `ServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}`: Creates or updates a Search service in the given resource group.
- `ServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}`: Deletes a Search service in the given resource group, along with its associated resources.
- `ServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}`: Updates an existing Search service in the given resource group.
- `QueryKeysCreate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/createQueryKey/{name}`: Generates a new query key for the specified Search service.
- `QueryKeysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/deleteQueryKey/{key}`: Deletes the specified query key.
- `AdminKeysGet` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listAdminKeys`: Gets the primary and secondary admin API keys for the specified Azure Cognitive Search service.
- `QueryKeysListBySearchService` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listQueryKeys`: Returns the list of query API keys for the given Azure Cognitive Search service.
- `PrivateEndpointConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/privateEndpointConnections/{privateEndpointConnectionName}`: Gets the details of the private endpoint connection to the Search service in the given resource…
- `PrivateEndpointConnectionsUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/privateEndpointConnections/{privateEndpointConnectionName}`: Updates a Private Endpoint connection to the Search service in the given resource group.
- `PrivateEndpointConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/privateEndpointConnections/{privateEndpointConnectionName}`: Disconnects the private endpoint connection and deletes it from the Search service.
- `AdminKeysRegenerate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/regenerateAdminKey/{keyKind}`: Regenerates either the primary or secondary admin API key.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-search-2019-10-01-preview-swagger/`.
