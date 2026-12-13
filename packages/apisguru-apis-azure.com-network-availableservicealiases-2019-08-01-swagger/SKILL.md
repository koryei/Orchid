---
name: apisguru-apis-azure-com-network-availableservicealiases-20-e6f60
description: Call the NetworkManagementClient API (version 2019-08-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-availableservicealiases-2019-08-01-swagger. Use when a task mentions NetworkManagementClient or operations such as AvailableServiceAliasesList, AvailableServiceAliasesListByResourceGroup.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-availableservicealiases-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-availableservicealiases-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `AvailableServiceAliasesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableServiceAliases`: Gets all available service aliases for this subscription in this region.
- `AvailableServiceAliasesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableServiceAliases`: Gets all available service aliases for this resource group in this region.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-availableservicealiases-2019-08-01-swagger/`.
