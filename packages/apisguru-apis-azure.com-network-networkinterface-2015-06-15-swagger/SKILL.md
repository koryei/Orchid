---
name: apisguru-apis-azure-com-network-networkinterface-2015-06-1-e3bc6
description: Call the NetworkManagementClient API (version 2015-06-15, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networkinterface-2015-06-15-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkInterfacesListAll, NetworkInterfacesList, NetworkInterfacesGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-networkinterface-2015-06-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-networkinterface-2015-06-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `NetworkInterfacesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces`: Gets all network interfaces in a subscription.
- `NetworkInterfacesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces`: Gets all network interfaces in a resource group.
- `NetworkInterfacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}`: Gets information about the specified network interface.
- `NetworkInterfacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}`: Creates or updates a network interface.
- `NetworkInterfacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}`: Deletes the specified network interface.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networkinterface-2015-06-15-swagger/`.
