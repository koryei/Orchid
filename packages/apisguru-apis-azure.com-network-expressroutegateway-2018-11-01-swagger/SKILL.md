---
name: apisguru-apis-azure-com-network-expressroutegateway-2018-1-37bbc
description: Call the NetworkManagementClient API (version 2018-11-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-expressroutegateway-2018-11-01-swagger. Use when a task mentions NetworkManagementClient or operations such as ExpressRouteGatewaysListBySubscription, ExpressRouteGatewaysListByResourceGroup, ExpressRouteGatewaysGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-expressroutegateway-2018-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-expressroutegateway-2018-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `ExpressRouteGatewaysListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways`: Lists ExpressRoute gateways under a given subscription.
- `ExpressRouteGatewaysListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways`: Lists ExpressRoute gateways in a given resource group.
- `ExpressRouteGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}`: Fetches the details of a ExpressRoute gateway in a resource group.
- `ExpressRouteGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}`: Creates or updates a ExpressRoute gateway in a specified resource group.
- `ExpressRouteGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}`: Deletes the specified ExpressRoute gateway in a resource group.
- `ExpressRouteConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections`: Lists ExpressRouteConnections.
- `ExpressRouteConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}`: Gets the specified ExpressRouteConnection.
- `ExpressRouteConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}`: Creates a connection between an ExpressRoute gateway and an ExpressRoute circuit.
- `ExpressRouteConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}`: Deletes a connection to a ExpressRoute circuit.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-expressroutegateway-2018-11-01-swagger/`.
