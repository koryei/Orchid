---
name: apisguru-apis-azure-com-network-bastionhost-2019-06-01-swagger
description: Call the NetworkManagementClient API (version 2019-06-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-bastionhost-2019-06-01-swagger. Use when a task mentions NetworkManagementClient or operations such as BastionHostsList, BastionHostsListByResourceGroup, BastionHostsGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-bastionhost-2019-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-bastionhost-2019-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `BastionHostsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts`: Lists all Bastion Hosts in a subscription.
- `BastionHostsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts`: Lists all Bastion Hosts in a resource group.
- `BastionHostsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}`: Gets the specified Bastion Host.
- `BastionHostsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}`: Creates or updates the specified Bastion Host.
- `BastionHostsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}`: Deletes the specified Bastion Host.
- `BastionHostsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}`: Updates bastion host tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-bastionhost-2019-06-01-swagger/`.
