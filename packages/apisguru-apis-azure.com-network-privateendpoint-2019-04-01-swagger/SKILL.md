---
name: apisguru-apis-azure-com-network-privateendpoint-2019-04-01-3b498
description: Call the NetworkManagementClient API (version 2019-04-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-privateendpoint-2019-04-01-swagger. Use when a task mentions NetworkManagementClient or operations such as AvailablePrivateEndpointTypesList, PrivateEndpointsListBySubscription, AvailablePrivateEndpointTypesListByResourceGroup.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-privateendpoint-2019-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-privateendpoint-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `AvailablePrivateEndpointTypesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes`: Returns all of the resource types that can be linked to a Private Endpoint in this subscription in…
- `PrivateEndpointsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateEndpoints`: Gets all private endpoints in a subscription.
- `AvailablePrivateEndpointTypesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availablePrivateEndpointTypes`: Returns all of the resource types that can be linked to a Private Endpoint in this subscription in…
- `PrivateEndpointsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints`: Gets all private endpoints in a resource group.
- `PrivateEndpointsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}`: Gets the specified private endpoint by resource group.
- `PrivateEndpointsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}`: Creates or updates an private endpoint in the specified resource group.
- `PrivateEndpointsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateEndpoints/{privateEndpointName}`: Deletes the specified private endpoint.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-privateendpoint-2019-04-01-swagger/`.
