---
name: apisguru-apis-azure-com-network-virtualnetworkgateway-2015-ed551
description: Call the NetworkManagementClient API (version 2015-06-15, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetworkgateway-2015-06-15-swagger. Use when a task mentions NetworkManagementClient or operations such as VirtualNetworkGatewayConnections_List, VirtualNetworkGatewayConnections_Get, VirtualNetworkGatewayConnections_CreateOrUpdate.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure Network Virtual Network Gateway API (part of Azure Resource Manager) and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases, drawn from the operations this package really exposes:

- "List the virtual network gateway connections in my resource group" (`VirtualNetworkGatewayConnections_List`).
- "Get the shared key of a connection" or "Reset the shared key of a connection" (`VirtualNetworkGatewayConnections_GetSharedKey`, `VirtualNetworkGatewayConnections_ResetSharedKey`).
- "Create a local network gateway with this address space" (`LocalNetworkGateways_CreateOrUpdate`).
- "Delete the virtual network gateway" (`VirtualNetworkGateways_Delete`).
- "Generate a VPN client package for the P2S client" (`VirtualNetworkGateways_Generatevpnclientpackage`).
- "Reset the primary of the virtual network gateway" (`VirtualNetworkGateways_Reset`).
- "Show me the virtual network gateways in resource group X" (`VirtualNetworkGateways_List`).

Do not use it for other Azure services. It covers this one API provider and nothing else.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names use snake case, for example `virtual_network_gateways_list`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0. Pass an Azure access token as `accessToken`; it is sent as a bearer token.
5. Every call needs `subscriptionId` and `resourceGroupName`. Item operations also need the gateway or connection name, and create, update, reset and VPN package operations take a `body`.

## Operations (17)

- `VirtualNetworkGatewayConnections_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections`: retrieves all the virtual network gateway connections created in a resource group.
- `VirtualNetworkGatewayConnections_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: gets the specified virtual network gateway connection by resource group.
- `VirtualNetworkGatewayConnections_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: creates or updates a virtual network gateway connection in the specified resource group.
- `VirtualNetworkGatewayConnections_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: deletes the specified virtual network gateway connection.
- `VirtualNetworkGatewayConnections_GetSharedKey` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: retrieves the shared key of a virtual network gateway connection.
- `VirtualNetworkGatewayConnections_SetSharedKey` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: sets the shared key of a virtual network gateway connection.
- `VirtualNetworkGatewayConnections_ResetSharedKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`: resets the shared key of a virtual network gateway connection.
- `LocalNetworkGateways_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways`: gets all the local network gateways in a resource group.
- `LocalNetworkGateways_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: gets the specified local network gateway in a resource group.
- `LocalNetworkGateways_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: creates or updates a local network gateway in the specified resource group.
- `LocalNetworkGateways_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: deletes the specified local network gateway.
- `VirtualNetworkGateways_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways`: gets all virtual network gateways by resource group.
- `VirtualNetworkGateways_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: gets the specified virtual network gateway by resource group.
- `VirtualNetworkGateways_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: creates or updates a virtual network gateway in the specified resource group.
- `VirtualNetworkGateways_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: deletes the specified virtual network gateway.
- `VirtualNetworkGateways_Generatevpnclientpackage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`: generates a VPN client package for a P2S client of the virtual network gateway in the specified resource group.
- `VirtualNetworkGateways_Reset` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`: resets the primary of the virtual network gateway in the specified resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2015-06-15-swagger/`.
