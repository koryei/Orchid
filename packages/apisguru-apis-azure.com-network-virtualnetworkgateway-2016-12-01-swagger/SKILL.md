---
name: apisguru-apis-azure-com-network-virtualnetworkgateway-2016-dc7ec
description: Call the Azure Network virtual network gateway API (version 2016-12-01, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetworkgateway-2016-12-01-swagger. Use when a task mentions virtual network gateways, local network gateways, VPN or IPsec connections, connection shared keys, BGP peer status, advertised or learned routes, or operations such as VirtualNetworkGateways_List, VirtualNetworkGatewayConnections_GetSharedKey or VirtualNetworkGateways_Reset.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task has to read or change Azure virtual network gateways, local network gateways, or the connections between them, and you want a typed client or ready-made MCP tools instead of hand-written HTTP calls.

A *virtual network gateway* is the Azure resource that connects a virtual network to other networks. A *local network gateway* represents the remote side, such as a branch office. A *connection* links the two, for example over IPsec.

Concrete triggers, each drawn from a real operation:

- "List the virtual network gateways in resource group X." → `virtual_network_gateways_list`
- "What is the BGP peer status of gateway `vng1`?" → `virtual_network_gateways_get_bgp_peer_status`
- "Show the routes the gateway advertises to peer 10.0.0.1." → `virtual_network_gateways_get_advertised_routes`
- "Which routes has the gateway learned?" → `virtual_network_gateways_get_learned_routes`
- "Give me the shared key of connection `conn1`." → `connections_get_shared_key`
- "Set the shared key, or reset it to 128 characters." → `connections_set_shared_key`, `connections_reset_shared_key`
- "Create or update a site-to-site connection." → `connections_create_or_update`
- "Create a local network gateway for branch office 203.0.113.10." → `local_network_gateways_create_or_update`
- "Download the VPN client package for the point-to-site clients." → `virtual_network_gateways_generate_vpn_client_package`
- "Reset the gateway after a bad configuration." → `virtual_network_gateways_reset`
- "Delete the connection / the local gateway / the gateway." → `connections_delete`, `local_network_gateways_delete`, `virtual_network_gateways_delete`

Do not use it for other Azure services, and do not use it for tasks that need no Azure call at all.

## How to use it

1. SDK: `OrchidClient` lives in `src/client.ts`. Construct it with `new OrchidClient({ accessToken, subscriptionId })` or the `createClient` factory. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation; `createMcpServer(client)` builds a server whose `callTool(name, input)` runs the matching SDK call and returns the JSON result as text.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`), scope `user_impersonation`. Pass the token as `accessToken`, either a string or a function that returns one (a function is called once per request, so it can refresh an expiring token).
5. Path parameters: `subscriptionId` comes from the client options in the SDK, while the MCP tools take it in every input. `resourceGroupName` is required everywhere.
6. Errors: a failed call throws `ApiError` with `status` and `body`. Retries cover 429, 502, 503 and 504, and each attempt times out after 15 seconds by default.

## Operations (20)

Each entry gives the MCP tool name, the OpenAPI operation id, the method and path, and what it does.

- `connections_list` (`VirtualNetworkGatewayConnections_List`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections`: lists every connection in a resource group.
- `connections_get` (`VirtualNetworkGatewayConnections_Get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: gets one connection.
- `connections_create_or_update` (`VirtualNetworkGatewayConnections_CreateOrUpdate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: creates or updates a connection.
- `connections_delete` (`VirtualNetworkGatewayConnections_Delete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: deletes a connection.
- `connections_get_shared_key` (`VirtualNetworkGatewayConnections_GetSharedKey`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: reads the shared key.
- `connections_set_shared_key` (`VirtualNetworkGatewayConnections_SetSharedKey`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: sets the shared key.
- `connections_reset_shared_key` (`VirtualNetworkGatewayConnections_ResetSharedKey`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`: resets the shared key; `keyLength` must be between 1 and 128.
- `local_network_gateways_list` (`LocalNetworkGateways_List`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways`: lists the local network gateways in a resource group.
- `local_network_gateways_get` (`LocalNetworkGateways_Get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: gets one local network gateway.
- `local_network_gateways_create_or_update` (`LocalNetworkGateways_CreateOrUpdate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: creates or updates a local network gateway.
- `local_network_gateways_delete` (`LocalNetworkGateways_Delete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}`: deletes a local network gateway.
- `virtual_network_gateways_list` (`VirtualNetworkGateways_List`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways`: lists the virtual network gateways in a resource group.
- `virtual_network_gateways_get` (`VirtualNetworkGateways_Get`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: gets one virtual network gateway.
- `virtual_network_gateways_create_or_update` (`VirtualNetworkGateways_CreateOrUpdate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: creates or updates a virtual network gateway.
- `virtual_network_gateways_delete` (`VirtualNetworkGateways_Delete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`: deletes a virtual network gateway.
- `virtual_network_gateways_generate_vpn_client_package` (`VirtualNetworkGateways_Generatevpnclientpackage`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`: generates a VPN client package for point-to-site clients and returns its URL. The body is `{ ProcessorArchitecture: "Amd64" | "X86" }`.
- `virtual_network_gateways_get_advertised_routes` (`VirtualNetworkGateways_GetAdvertisedRoutes`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`: lists the routes advertised to a peer. The `peer` query parameter is required.
- `virtual_network_gateways_get_bgp_peer_status` (`VirtualNetworkGateways_GetBgpPeerStatus`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`: reports the status of every BGP peer. The `peer` query parameter is optional.
- `virtual_network_gateways_get_learned_routes` (`VirtualNetworkGateways_GetLearnedRoutes`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`: lists the routes the gateway has learned, including from BGP peers.
- `virtual_network_gateways_reset` (`VirtualNetworkGateways_Reset`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`: resets the primary gateway instance. The `gatewayVip` query parameter is optional.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetworkgateway-2016-12-01-swagger/`.
