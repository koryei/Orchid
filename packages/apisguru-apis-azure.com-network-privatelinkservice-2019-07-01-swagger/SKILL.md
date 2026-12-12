---
name: apisguru-apis-azure-com-network-privatelinkservice-2019-07-0a2ca
description: Call the NetworkManagementClient API (version 2019-07-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-privatelinkservice-2019-07-01-swagger. Use when a task mentions NetworkManagementClient or operations such as PrivateLinkServicesListAutoApprovedPrivateLinkServices, PrivateLinkServicesCheckPrivateLinkServiceVisibility, PrivateLinkServicesListBySubscription.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-privatelinkservice-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-privatelinkservice-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `PrivateLinkServicesListAutoApprovedPrivateLinkServices` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices`: Returns all of the private link service ids that can be linked to a Private Endpoint with auto…
- `PrivateLinkServicesCheckPrivateLinkServiceVisibility` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility`: Checks whether the subscription is visible to private link service.
- `PrivateLinkServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices`: Gets all private link service in a subscription.
- `PrivateLinkServicesListAutoApprovedPrivateLinkServicesByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices`: Returns all of the private link service ids that can be linked to a Private Endpoint with auto…
- `PrivateLinkServicesCheckPrivateLinkServiceVisibilityByResourceGroup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility`: Checks whether the subscription is visible to private link service in the specified resource group.
- `PrivateLinkServicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices`: Gets all private link services in a resource group.
- `PrivateLinkServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}`: Gets the specified private link service by resource group.
- `PrivateLinkServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}`: Creates or updates an private link service in the specified resource group.
- `PrivateLinkServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}`: Deletes the specified private link service.
- `PrivateLinkServicesUpdatePrivateEndpointConnection` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}`: Approve or reject private end point connection for a private link service in a subscription.
- `PrivateLinkServicesDeletePrivateEndpointConnection` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices/{serviceName}/privateEndpointConnections/{peConnectionName}`: Delete private end point connection for a private link service in a subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-privatelinkservice-2019-07-01-swagger/`.
