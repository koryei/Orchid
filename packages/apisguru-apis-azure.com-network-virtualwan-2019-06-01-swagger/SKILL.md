---
name: apisguru-apis-azure-com-network-virtualwan-2019-06-01-swagger
description: Call the VirtualWANAsAServiceManagementClient API (version 2019-06-01, 49 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualwan-2019-06-01-swagger. Use when a task mentions VirtualWANAsAServiceManagementClient or operations such as P2sVpnGatewaysList, VirtualHubsList, VirtualWansList.
---

# VirtualWANAsAServiceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VirtualWANAsAServiceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualwan-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualwan-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 49 shown)

- `P2sVpnGatewaysList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways`: Lists all the P2SVpnGateways in a subscription.
- `VirtualHubsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs`: Lists all the VirtualHubs in a subscription.
- `VirtualWansList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans`: Lists all the VirtualWANs in a subscription.
- `VpnGatewaysList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways`: Lists all the VpnGateways in a subscription.
- `VpnSitesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites`: Lists all the VpnSites in a subscription.
- `P2sVpnGatewaysListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways`: Lists all the P2SVpnGateways in a resource group.
- `P2sVpnGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`: Retrieves the details of a virtual wan p2s vpn gateway.
- `P2sVpnGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`: Creates a virtual wan p2s vpn gateway if it doesn't exist else updates the existing gateway.
- `P2sVpnGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`: Deletes a virtual wan p2s vpn gateway.
- `P2sVpnGatewaysUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}`: Updates virtual wan p2s vpn gateway tags.
- `P2sVpnGatewaysGenerateVpnProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile`: Generates VPN profile for P2S client of the P2SVpnGateway in the specified resource group.
- `P2sVpnGatewaysGetP2sVpnConnectionHealth` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/getP2sVpnConnectionHealth`: Gets the connection health of P2S clients of the virtual wan P2SVpnGateway in the specified…
- `VirtualHubsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs`: Lists all the VirtualHubs in a resource group.
- `VirtualHubsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Retrieves the details of a VirtualHub.
- `VirtualHubsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Creates a VirtualHub resource if it doesn't exist else updates the existing VirtualHub.
- `VirtualHubsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Deletes a VirtualHub.
- `VirtualHubsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Updates VirtualHub tags.
- `HubVirtualNetworkConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`: Retrieves the details of all HubVirtualNetworkConnections.
- `HubVirtualNetworkConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`: Retrieves the details of a HubVirtualNetworkConnection.
- `VirtualWansListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans`: Lists all the VirtualWANs in a resource group.
- `VirtualWansGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Retrieves the details of a VirtualWAN.
- `VirtualWansCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Creates a VirtualWAN resource if it doesn't exist else updates the existing VirtualWAN.
- `VirtualWansDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Deletes a VirtualWAN.
- `VirtualWansUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Updates a VirtualWAN tags.
- `SupportedSecurityProviders` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/supportedSecurityProviders`: Gives the supported security providers for the virtual wan.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualwan-2019-06-01-swagger/`.
