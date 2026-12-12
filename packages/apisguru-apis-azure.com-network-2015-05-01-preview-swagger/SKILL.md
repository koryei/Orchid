---
name: apisguru-apis-azure-com-network-2015-05-01-preview-swagger
description: Call the NetworkResourceProviderClient API (version 2015-05-01-preview, 87 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-2015-05-01-preview-swagger. Use when a task mentions NetworkResourceProviderClient or operations such as ApplicationGatewaysListAll, ExpressRouteCircuitsListAll, ExpressRouteServiceProvidersList.
---

# NetworkResourceProviderClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkResourceProviderClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-2015-05-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-2015-05-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 87 shown)

- `ApplicationGatewaysListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways`: The List application gateway operation retrieves all the application gateways in a subscription.
- `ExpressRouteCircuitsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`: The List ExpressRouteCircuit operation retrieves all the ExpressRouteCircuits in a subscription.
- `ExpressRouteServiceProvidersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`: The List ExpressRouteServiceProvider operation retrieves all the available…
- `LoadBalancersListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`: The List loadBalancer operation retrieves all the load balancers in a subscription.
- `CheckDnsNameAvailability` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability`: Checks whether a domain name in the cloudapp.net zone is available for use.
- `UsagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages`: Lists compute usages for a subscription.
- `NetworkInterfacesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces`: The List networkInterfaces operation retrieves all the networkInterfaces in a subscription.
- `NetworkSecurityGroupsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`: The list NetworkSecurityGroups returns all network security groups in a subscription
- `PublicIpAddressesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses`: The List publicIpAddress operation retrieves all the publicIpAddresses in a subscription.
- `RouteTablesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables`: The list RouteTables returns all route tables in a subscription
- `VirtualNetworksListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualnetworks`: The list VirtualNetwork returns all Virtual Networks in a subscription
- `ApplicationGatewaysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`: The List ApplicationGateway operation retrieves all the application gateways in a resource group.
- `ApplicationGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`: The Get application gateway operation retrieves information about the specified application gateway.
- `ApplicationGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`: The Put ApplicationGateway operation creates/updates a ApplicationGateway
- `ApplicationGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`: The delete application gateway operation deletes the specified application gateway.
- `ApplicationGatewaysStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start`: The Start ApplicationGateway operation starts application gateway in the specified resource group…
- `ApplicationGatewaysStop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop`: The STOP ApplicationGateway operation stops application gateway in the specified resource group…
- `VirtualNetworkGatewayConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections`: The List VirtualNetworkGatewayConnections operation retrieves all the virtual network gateways…
- `VirtualNetworkGatewayConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: The Get VirtualNetworkGatewayConnection operation retrieves information about the specified…
- `VirtualNetworkGatewayConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}`: The Put VirtualNetworkGatewayConnection operation creates/updates a virtual network gateway…
- `VirtualNetworkGatewayConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/`: The Delete VirtualNetworkGatewayConnection operation deletes the specified virtual network Gateway…
- `VirtualNetworkGatewayConnectionsGetSharedKey` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: The Get VirtualNetworkGatewayConnectionSharedKey operation retrieves information about the…
- `VirtualNetworkGatewayConnectionsSetSharedKey` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey`: The Put VirtualNetworkGatewayConnectionSharedKey operation sets the virtual network gateway…
- `VirtualNetworkGatewayConnectionsResetSharedKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`: The VirtualNetworkGatewayConnectionResetSharedKey operation resets the virtual network gateway…
- `ExpressRouteCircuitsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`: The List ExpressRouteCircuit operation retrieves all the ExpressRouteCircuits in a resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-2015-05-01-preview-swagger/`.
