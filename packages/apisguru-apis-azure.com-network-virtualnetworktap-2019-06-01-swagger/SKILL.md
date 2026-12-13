---
name: apisguru-apis-azure-com-network-virtualnetworktap-2019-06-81390
description: Call the NetworkManagementClient API (version 2019-06-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-virtualnetworktap-2019-06-01-swagger. Use when a task mentions NetworkManagementClient or operations such as VirtualNetworkTapsListAll, VirtualNetworkTapsListByResourceGroup, VirtualNetworkTapsGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-virtualnetworktap-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-virtualnetworktap-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `VirtualNetworkTapsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps`: Gets all the VirtualNetworkTaps in a subscription.
- `VirtualNetworkTapsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps`: Gets all the VirtualNetworkTaps in a subscription.
- `VirtualNetworkTapsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}`: Gets information about the specified virtual network tap.
- `VirtualNetworkTapsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}`: Creates or updates a Virtual Network Tap.
- `VirtualNetworkTapsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}`: Deletes the specified virtual network tap.
- `VirtualNetworkTapsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}`: Updates an VirtualNetworkTap tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-virtualnetworktap-2019-06-01-swagger/`.
