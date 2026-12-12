---
name: apisguru-apis-azure-com-network-ipgroups-2019-09-01-swagger
description: Call the NetworkManagementClient API (version 2019-09-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-ipgroups-2019-09-01-swagger. Use when a task mentions NetworkManagementClient or operations such as IpGroupsList, IpGroupsListByResourceGroup, IpGroupsGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-ipgroups-2019-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-ipgroups-2019-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `IpGroupsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ipGroups`: Gets all IpGroups in a subscription.
- `IpGroupsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups`: Gets all IpGroups in a resource group.
- `IpGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}`: Gets the specified ipGroups.
- `IpGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}`: Creates or updates an ipGroups in a specified resource group.
- `IpGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}`: Deletes the specified ipGroups.
- `IpGroupsUpdateGroups` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ipGroups/{ipGroupsName}`: Updates tags of an IpGroups resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-ipgroups-2019-09-01-swagger/`.
