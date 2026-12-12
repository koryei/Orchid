---
name: apisguru-apis-azure-com-network-virtualnetworkgateway-2018-a732c
description: Call the Azure Network Management API (NetworkManagementClient, version 2018-01-01, 28 operations) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger. Use when a task mentions virtual network gateways, local network gateways, VPN gateway connections, BGP peer status, shared keys or VPN client packages.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task concerns Azure virtual network gateways, local network gateways or the VPN connections between them. It gives you a typed, dependency-free client and ready-made MCP tools instead of hand-written HTTP calls.

Trigger phrases that should select this package:

- "List the virtual network gateways in resource group `rg1`." → `virtualNetworkGatewaysList` / `virtual_network_gateways_list`
- "Show the status of the BGP peers of gateway `vpngw`." → `virtualNetworkGatewaysGetBgpPeerStatus` / `virtual_network_gateways_get_bgp_peer_status`
- "Which routes is gateway `vpngw` advertising to peer `10.0.0.1`?" → `virtualNetworkGatewaysGetAdvertisedRoutes` / `virtual_network_gateways_get_advertised_routes`
- "Read (or set, or reset) the shared key of connection `conn1`." → `connectionsGetSharedKey`, `connectionsSetSharedKey`, `connectionsResetSharedKey`
- "Create or update a local network gateway with address space `12.0.0.0/8`." → `localNetworkGatewaysCreateOrUpdate` / `local_network_gateways_create_or_update`
- "Tag gateway `vpngw` with `env=prod`." → `virtualNetworkGatewaysUpdateTags` / `virtual_network_gateways_update_tags`
- "Generate a VPN client package for the point-to-site clients of gateway `vpngw`." → `virtualNetworkGatewaysGeneratevpnclientpackage` / `virtual_network_gateways_generatevpnclientpackage`
- "Resolve the VPN profile package URL for gateway `vpngw`." → `virtualNetworkGatewaysGetVpnProfilePackageUrl` / `virtual_network_gateways_get_vpn_profile_package_url`
- "Restart (reset) the primary of gateway `vpngw`." → `virtualNetworkGatewaysReset` / `virtual_network_gateways_reset`
- "Which VPN devices are supported by gateway `vpngw`?" → `virtualNetworkGatewaysSupportedVpnDevices` / `virtual_network_gateways_supported_vpn_devices`
- "List the connections of gateway `vpngw`." → `virtualNetworkGatewaysListConnections` / `virtual_network_gateways_list_connections`

Do not use it for Azure resources outside this API version: public IP addresses, virtual networks, subnets and route tables are not part of it.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger/src/client.ts`. Start with `createClient({ authToken })` or `new OrchidClient(options)`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and each operation is also a typed method such as `virtualNetworkGatewaysGet`.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger/src/mcp.ts`. `MCP_SERVER.callTool(name, input)` runs one tool. `MCP_TOOLS` has one tool per operation with a strict input schema, named from the operation id in snake case.
3. Base URL: `https://management.azure.com`. Every request also carries `api-version=2018-01-01` unless you set another one.
4. Authentication: OAuth 2.0 (`azure_auth`, Azure Active Directory). Pass a bearer token as `authToken`, or install a refresh function with `client.useTokenProvider(fn)`. Concurrent calls share one token refresh.
5. Path parameters are always required: `subscriptionId`, `resourceGroupName`, plus the resource name of the operation (`virtualNetworkGatewayConnectionName`, `localNetworkGatewayName` or `virtualNetworkGatewayName`). Optional query parameters are `peer` for the advertised-routes and BGP-peer-status calls, and `gatewayVip` for reset.

## Operations (28)

- `VirtualNetworkGatewayConnections_List` — `GET .../connections`: list the connections in a resource group.
- `VirtualNetworkGatewayConnections_Get` — `GET .../connections/{virtualNetworkGatewayConnectionName}`: get one connection.
- `VirtualNetworkGatewayConnections_CreateOrUpdate` — `PUT` on the same path, with a `VirtualNetworkGatewayConnection` body.
- `VirtualNetworkGatewayConnections_Delete` — `DELETE` on the same path.
- `VirtualNetworkGatewayConnections_UpdateTags` — `PATCH` on the same path, with a tags body.
- `VirtualNetworkGatewayConnections_GetSharedKey` — `GET .../connections/{virtualNetworkGatewayConnectionName}/sharedkey`.
- `VirtualNetworkGatewayConnections_SetSharedKey` — `PUT` on the sharedkey path, with a `{ value }` body.
- `VirtualNetworkGatewayConnections_ResetSharedKey` — `POST` on the sharedkey/reset path, with a `{ keyLength }` body (1 to 128).
- `VirtualNetworkGateways_VpnDeviceConfigurationScript` — `POST .../connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`, returns XML.
- `LocalNetworkGateways_List`, `_Get`, `_CreateOrUpdate`, `_Delete`, `_UpdateTags` — `GET`, `GET`, `PUT`, `DELETE`, `PATCH` under `.../localNetworkGateways`.
- `VirtualNetworkGateways_List`, `_Get`, `_CreateOrUpdate`, `_Delete`, `_UpdateTags` — `GET`, `GET`, `PUT`, `DELETE`, `PATCH` under `.../virtualNetworkGateways`.
- `VirtualNetworkGateways_ListConnections` — `GET .../virtualNetworkGateways/{virtualNetworkGatewayName}/connections`.
- `VirtualNetworkGateways_Generatevpnclientpackage` and `_GenerateVpnProfile` — `POST`, with a `VpnClientParameters` body, returning a URL string.
- `VirtualNetworkGateways_GetAdvertisedRoutes` and `_GetLearnedRoutes` — `POST`, returning a `GatewayRouteListResult`.
- `VirtualNetworkGateways_GetBgpPeerStatus` — `POST`, optional `peer`, returning a `BgpPeerStatusListResult`.
- `VirtualNetworkGateways_GetVpnProfilePackageUrl` and `_SupportedVpnDevices` — `POST`, returning a string.
- `VirtualNetworkGateways_Reset` — `POST`, optional `gatewayVip`, returning the gateway.

`...` stands for `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network`.

## Errors

- A failed HTTP call throws `ApiError` with `status` and `body`.
- `429`, `502`, `503` and `504` are retried twice by default, honouring `Retry-After`.
- A `401` drops the cached token, so the next call refreshes it.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-01-01-swagger/`.
