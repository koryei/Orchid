---
name: apisguru-apis-azure-com-network-expressroutecircuit-2015-0-7dea8
description: Call the NetworkManagementClient API (version 2015-06-15, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-expressroutecircuit-2015-06-15-swagger. Use when a task mentions NetworkManagementClient or operations such as ExpressRouteCircuitsListAll, ExpressRouteServiceProvidersList, ExpressRouteCircuitsList.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-expressroutecircuit-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-expressroutecircuit-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `ExpressRouteCircuitsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`: Gets all the express route circuits in a subscription.
- `ExpressRouteServiceProvidersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`: Gets all the available express route service providers.
- `ExpressRouteCircuitsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`: Gets all the express route circuits in a resource group.
- `ExpressRouteCircuitsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`: Gets information about the specified express route circuit.
- `ExpressRouteCircuitsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`: Creates or updates an express route circuit.
- `ExpressRouteCircuitsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`: Deletes the specified express route circuit.
- `ExpressRouteCircuitsListArpTable` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/arpTable`: The ListArpTable from ExpressRouteCircuit operation retrieves the currently advertised arp table…
- `ExpressRouteCircuitAuthorizationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations`: Gets all authorizations in an express route circuit.
- `ExpressRouteCircuitAuthorizationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`: Gets the specified authorization from the specified express route circuit.
- `ExpressRouteCircuitAuthorizationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`: Creates or updates an authorization in the specified express route circuit.
- `ExpressRouteCircuitAuthorizationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`: Deletes the specified authorization from the specified express route circuit.
- `ExpressRouteCircuitPeeringsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings`: Gets all peerings in a specified express route circuit.
- `ExpressRouteCircuitPeeringsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}`: Gets the specified authorization from the specified express route circuit.
- `ExpressRouteCircuitPeeringsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}`: Creates or updates a peering in the specified express route circuits.
- `ExpressRouteCircuitPeeringsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}`: Deletes the specified peering from the specified express route circuit.
- `ExpressRouteCircuitsListRoutesTable` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/routesTable`: The ListRoutesTable from ExpressRouteCircuit operation retrieves the currently advertised routes…
- `ExpressRouteCircuitsListStats` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats`: The ListStats ExpressRouteCircuit operation retrieves all the stats from a ExpressRouteCircuits in…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-expressroutecircuit-2015-06-15-swagger/`.
