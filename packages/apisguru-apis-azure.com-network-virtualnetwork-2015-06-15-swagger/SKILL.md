---
name: apisguru-apis-azure-com-network-virtualnetwork-2015-06-15-b357c
description: Call the NetworkManagementClient API (version 2015-06-15, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetwork-2015-06-15-swagger. Use when a task mentions NetworkManagementClient or operations such as VirtualNetworksListAll, VirtualNetworksGet, VirtualNetworksCreateOrUpdate.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualnetwork-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualnetwork-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `VirtualNetworksListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualnetworks`: Gets all virtual networks in a subscription.
- `VirtualNetworksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`: Gets the specified virtual network by resource group.
- `VirtualNetworksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`: Creates or updates a virtual network in the specified resource group.
- `VirtualNetworksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`: Deletes the specified virtual network.
- `VirtualNetworksList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks`: Gets all virtual networks in a resource group.
- `SubnetsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets`: Gets all subnets in a virtual network.
- `SubnetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}`: Gets the specified subnet by virtual network and resource group.
- `SubnetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}`: Creates or updates a subnet in the specified virtual network.
- `SubnetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualnetworks/{virtualNetworkName}/subnets/{subnetName}`: Deletes the specified subnet.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetwork-2015-06-15-swagger/`.
