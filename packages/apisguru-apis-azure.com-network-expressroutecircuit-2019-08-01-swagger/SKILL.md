---
name: apisguru-apis-azure-com-network-expressroutecircuit-2019-0-91cff
description: Call the NetworkManagementClient API (version 2019-08-01, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-expressroutecircuit-2019-08-01-swagger. Use when a task mentions NetworkManagementClient or operations such as ExpressRouteCircuitsListAll, ExpressRouteServiceProvidersList, ExpressRouteCircuitsList.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-expressroutecircuit-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-expressroutecircuit-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `ExpressRouteCircuitsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits`: Gets all the express route circuits in a subscription.
- `ExpressRouteServiceProvidersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders`: Gets all the available express route service providers.
- `ExpressRouteCircuitsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits`: Gets all the express route circuits in a resource group.
- `ExpressRouteCircuitsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`: Gets information about the specified express route circuit.
- `ExpressRouteCircuitsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`: Creates or updates an express route circuit.
- `ExpressRouteCircuitsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`: Deletes the specified express route circuit.
- `ExpressRouteCircuitsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}`: Updates an express route circuit tags.
- `ExpressRouteCircuitAuthorizationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations`: Gets all authorizations in an express route circuit.
- `ExpressRouteCircuitAuthorizationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`: Gets the specified authorization from the specified express route circuit.
- `ExpressRouteCircuitAuthorizationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`: Creates or updates an authorization in the specified express route circuit.
- `ExpressRouteCircuitAuthorizationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}`: Deletes the specified authorization from the specified express route circuit.
- `ExpressRouteCircuitPeeringsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings`: Gets all peerings in a specified express route circuit.
- `ExpressRouteCircuitPeeringsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}`: Gets the specified peering for the express route circuit.
- `ExpressRouteCircuitPeeringsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}`: Creates or updates a peering in the specified express route circuits.
- `ExpressRouteCircuitPeeringsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}`: Deletes the specified peering from the specified express route circuit.
- `ExpressRouteCircuitsListArpTable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}`: Gets the currently advertised ARP table associated with the express route circuit in a resource…
- `ExpressRouteCircuitConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections`: Gets all global reach connections associated with a private peering in an express route circuit.
- `ExpressRouteCircuitConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}`: Gets the specified Express Route Circuit Connection from the specified express route circuit.
- `ExpressRouteCircuitConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}`: Creates or updates a Express Route Circuit Connection in the specified express route circuits.
- `ExpressRouteCircuitConnectionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}`: Deletes the specified Express Route Circuit Connection from the specified express route circuit.
- `PeerExpressRouteCircuitConnectionsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/peerConnections`: Gets all global reach peer connections associated with a private peering in an express route…
- `PeerExpressRouteCircuitConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/peerConnections/{connectionName}`: Gets the specified Peer Express Route Circuit Connection from the specified express route circuit.
- `ExpressRouteCircuitsListRoutesTable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}`: Gets the currently advertised routes table associated with the express route circuit in a resource…
- `ExpressRouteCircuitsListRoutesTableSummary` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`: Gets the currently advertised routes table summary associated with the express route circuit in a…
- `ExpressRouteCircuitsGetPeeringStats` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats`: Gets all stats from an express route circuit in a resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-expressroutecircuit-2019-08-01-swagger/`.
