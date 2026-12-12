---
name: apisguru-apis-azure-com-network-networkprofile-2018-12-01-8bc1a
description: Call the NetworkManagementClient API (version 2018-12-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networkprofile-2018-12-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkProfilesListAll, NetworkProfilesList, NetworkProfilesGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-networkprofile-2018-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-networkprofile-2018-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `NetworkProfilesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles`: Gets all the network profiles in a subscription.
- `NetworkProfilesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles`: Gets all network profiles in a resource group.
- `NetworkProfilesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}`: Gets the specified network profile in a specified resource group.
- `NetworkProfilesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}`: Creates or updates a network profile.
- `NetworkProfilesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}`: Deletes the specified network profile.
- `NetworkProfilesUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}`: Updates network profile tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networkprofile-2018-12-01-swagger/`.
