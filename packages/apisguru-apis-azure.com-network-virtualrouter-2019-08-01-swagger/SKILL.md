---
name: apisguru-apis-azure-com-network-virtualrouter-2019-08-01-swagger
description: Call the NetworkManagementClient API (version 2019-08-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualrouter-2019-08-01-swagger. Use when a task mentions NetworkManagementClient or operations such as VirtualRoutersList, VirtualRoutersListByResourceGroup, VirtualRoutersGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualrouter-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualrouter-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `VirtualRoutersList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters`: Gets all the Virtual Routers in a subscription.
- `VirtualRoutersListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters`: Lists all Virtual Routers in a resource group.
- `VirtualRoutersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}`: Gets the specified Virtual Router.
- `VirtualRoutersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}`: Creates or updates the specified Virtual Router.
- `VirtualRoutersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}`: Deletes the specified Virtual Router.
- `VirtualRoutersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}`: Updates a Virtual Router.
- `VirtualRouterPeeringsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings`: Lists all Virtual Router Peerings in a Virtual Router resource.
- `VirtualRouterPeeringsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}`: Gets the specified Virtual Router Peering.
- `VirtualRouterPeeringsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}`: Creates or updates the specified Virtual Router Peering.
- `VirtualRouterPeeringsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}`: Deletes the specified peering from a Virtual Router.
- `VirtualRouterPeeringsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}`: Updates a Virtual Router Peering.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualrouter-2019-08-01-swagger/`.
