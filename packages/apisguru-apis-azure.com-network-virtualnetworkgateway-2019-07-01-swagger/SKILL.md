---
name: apisguru-apis-azure-com-network-virtualnetworkgateway-2019-95453
description: Call the NetworkManagementClient API (version 2019-07-01, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger. Use when a task mentions NetworkManagementClient or operations such as VirtualNetworkGatewayConnectionsList, VirtualNetworkGatewayConnectionsGet, VirtualNetworkGatewayConnectionsCreateOrUpdate.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 36 shown)

- `VirtualNetworkGatewayConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections`: The List VirtualNetworkGatewayConnections operation retrieves all the virtual network gateways…
- `VirtualNetworkGatewayConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: Gets the specified virtual network gateway connection by resource group.
- `VirtualNetworkGatewayConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: Creates or updates a virtual network gateway connection in the specified resource group.
- `VirtualNetworkGatewayConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: Deletes the specified virtual network Gateway connection.
- `VirtualNetworkGatewayConnectionsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: Updates a virtual network gateway connection tags.
- `VirtualNetworkGatewayConnectionsGetSharedKey` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: The Get VirtualNetworkGatewayConnectionSharedKey operation retrieves information about the…
- `VirtualNetworkGatewayConnectionsSetSharedKey` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: The Put VirtualNetworkGatewayConnectionSharedKey operation sets the virtual network gateway…
- `VirtualNetworkGatewayConnectionsResetSharedKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`: The VirtualNetworkGatewayConnectionResetSharedKey operation resets the virtual network gateway…
- `VirtualNetworkGatewayConnectionsStartPacketCapture` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/startPacketCapture`: Starts packet capture on virtual network gateway connection in the specified resource group.
- `VirtualNetworkGatewayConnectionsStopPacketCapture` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/stopPacketCapture`: Stops packet capture on virtual network gateway connection in the specified resource group.
- `VirtualNetworkGatewaysVpnDeviceConfigurationScript` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`: Gets a xml format representation for vpn device configuration script.
- `LocalNetworkGatewaysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways`: Gets all the local network gateways in a resource group.
- `LocalNetworkGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: Gets the specified local network gateway in a resource group.
- `LocalNetworkGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: Creates or updates a local network gateway in the specified resource group.
- `LocalNetworkGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: Deletes the specified local network gateway.
- `LocalNetworkGatewaysUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: Updates a local network gateway tags.
- `VirtualNetworkGatewaysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways`: Gets all virtual network gateways by resource group.
- `VirtualNetworkGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: Gets the specified virtual network gateway by resource group.
- `VirtualNetworkGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: Creates or updates a virtual network gateway in the specified resource group.
- `VirtualNetworkGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: Deletes the specified virtual network gateway.
- `VirtualNetworkGatewaysUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: Updates a virtual network gateway tags.
- `VirtualNetworkGatewaysListConnections` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`: Gets all the connections in a virtual network gateway.
- `VirtualNetworkGatewaysGeneratevpnclientpackage` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`: Generates VPN client package for P2S client of the virtual network gateway in the specified…
- `VirtualNetworkGatewaysGenerateVpnProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`: Generates VPN profile for P2S client of the virtual network gateway in the specified resource group.
- `VirtualNetworkGatewaysGetAdvertisedRoutes` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`: This operation retrieves a list of routes the virtual network gateway is advertising to the…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/`.
