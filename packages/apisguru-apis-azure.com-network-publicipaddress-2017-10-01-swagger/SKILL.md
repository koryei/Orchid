---
name: apisguru-apis-azure-com-network-publicipaddress-2017-10-01-b4bed
description: Call the NetworkManagementClient API (version 2017-10-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-publicipaddress-2017-10-01-swagger. Use when a task mentions NetworkManagementClient or operations such as PublicIPAddressesListAll, PublicIPAddressesList, PublicIPAddressesGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-publicipaddress-2017-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-publicipaddress-2017-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `PublicIPAddressesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses`: Gets all the public IP addresses in a subscription.
- `PublicIPAddressesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses`: Gets all public IP addresses in a resource group.
- `PublicIPAddressesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}`: Gets the specified public IP address in a specified resource group.
- `PublicIPAddressesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}`: Creates or updates a static or dynamic public IP address.
- `PublicIPAddressesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}`: Deletes the specified public IP address.
- `PublicIPAddressesUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}`: Updates public IP address tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-publicipaddress-2017-10-01-swagger/`.
