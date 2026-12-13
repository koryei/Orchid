---
name: apisguru-apis-azure-com-network-virtualwan-2018-06-01-swagger
description: Call the VirtualWANAsAServiceManagementClient API (version 2018-06-01, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger. Use when a task mentions VirtualWANAsAServiceManagementClient or operations such as VirtualHubsList, VirtualWANsList, VpnGatewaysList.
---

# VirtualWANAsAServiceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VirtualWANAsAServiceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 31 shown)

- `VirtualHubsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs`: Lists all the VirtualHubs in a subscription.
- `VirtualWANsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans`: Lists all the VirtualWANs in a subscription.
- `VpnGatewaysList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways`: Lists all the VpnGateways in a subscription.
- `VpnSitesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites`: Lists all the VpnSites in a subscription.
- `VirtualHubsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs`: Lists all the VirtualHubs in a resource group.
- `VirtualHubsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Retrieves the details of a VirtualHub.
- `VirtualHubsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Creates a VirtualHub resource if it doesn't exist else updates the existing VirtualHub.
- `VirtualHubsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Deletes a VirtualHub.
- `VirtualHubsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}`: Updates VirtualHub tags.
- `HubVirtualNetworkConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`: Retrieves the details of all HubVirtualNetworkConnections.
- `HubVirtualNetworkConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`: Retrieves the details of a HubVirtualNetworkConnection.
- `VirtualWANsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans`: Lists all the VirtualWANs in a resource group.
- `VirtualWANsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Retrieves the details of a VirtualWAN.
- `VirtualWANsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Creates a VirtualWAN resource if it doesn't exist else updates the existing VirtualWAN.
- `VirtualWANsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Deletes a VirtualWAN.
- `VirtualWANsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}`: Updates a VirtualWAN tags.
- `VpnSitesConfigurationDownload` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{virtualWANName}/vpnConfiguration`: Gives the sas-url to download the configurations for vpn-sites in a resource group.
- `VpnGatewaysListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways`: Lists all the VpnGateways in a resource group.
- `VpnGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`: Retrieves the details of a virtual wan vpn gateway.
- `VpnGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`: Creates a virtual wan vpn gateway if it doesn't exist else updates the existing gateway.
- `VpnGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`: Deletes a virtual wan vpn gateway.
- `VpnGatewaysUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}`: Updates virtual wan vpn gateway tags.
- `VpnConnectionsListByVpnGateway` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections`: Retrieves all vpn connections for a particular virtual wan vpn gateway.
- `VpnConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`: Retrieves the details of a vpn connection.
- `VpnConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`: Creates a vpn connection to a scalable vpn gateway if it doesn't exist else updates the existing…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualwan-2018-06-01-swagger/`.
