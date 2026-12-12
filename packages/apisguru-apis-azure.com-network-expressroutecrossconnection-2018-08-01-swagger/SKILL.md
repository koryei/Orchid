---
name: apisguru-apis-azure-com-network-expressroutecrossconnectio-f6614
description: Call the ExpressRouteCrossConnection REST APIs API (version 2018-08-01, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-expressroutecrossconnection-2018-08-01-swagger. Use when a task mentions ExpressRouteCrossConnection REST APIs or operations such as ExpressRouteCrossConnectionsList, ExpressRouteCrossConnectionsListByResourceGroup, ExpressRouteCrossConnectionsGet.
---

# ExpressRouteCrossConnection REST APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ExpressRouteCrossConnection REST APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-expressroutecrossconnection-2018-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-expressroutecrossconnection-2018-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `ExpressRouteCrossConnectionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections`: Retrieves all the ExpressRouteCrossConnections in a subscription.
- `ExpressRouteCrossConnectionsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`: Retrieves all the ExpressRouteCrossConnections in a resource group.
- `ExpressRouteCrossConnectionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}`: Gets details about the specified ExpressRouteCrossConnection.
- `ExpressRouteCrossConnectionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}`: Update the specified ExpressRouteCrossConnection.
- `ExpressRouteCrossConnectionsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}`: Updates an express route cross connection tags.
- `ExpressRouteCrossConnectionPeeringsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings`: Gets all peerings in a specified ExpressRouteCrossConnection.
- `ExpressRouteCrossConnectionPeeringsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}`: Gets the specified peering for the ExpressRouteCrossConnection.
- `ExpressRouteCrossConnectionPeeringsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}`: Creates or updates a peering in the specified ExpressRouteCrossConnection.
- `ExpressRouteCrossConnectionPeeringsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}`: Deletes the specified peering from the ExpressRouteCrossConnection.
- `ExpressRouteCrossConnectionsListArpTable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}`: Gets the currently advertised ARP table associated with the express route cross connection in a…
- `ExpressRouteCrossConnectionsListRoutesTable` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}`: Gets the currently advertised routes table associated with the express route cross connection in a…
- `ExpressRouteCrossConnectionsListRoutesTableSummary` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`: Gets the route table summary associated with the express route cross connection in a resource group.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-expressroutecrossconnection-2018-08-01-swagger/`.
