---
name: apisguru-apis-azure-com-network-azurefirewall-2019-08-01-swagger
description: Call the NetworkManagementClient API (version 2019-08-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-azurefirewall-2019-08-01-swagger. Use when a task mentions NetworkManagementClient or operations such as AzureFirewallsListAll, AzureFirewallsList, AzureFirewallsGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-azurefirewall-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-azurefirewall-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `AzureFirewallsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls`: Gets all the Azure Firewalls in a subscription.
- `AzureFirewallsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls`: Lists all Azure Firewalls in a resource group.
- `AzureFirewallsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`: Gets the specified Azure Firewall.
- `AzureFirewallsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`: Creates or updates the specified Azure Firewall.
- `AzureFirewallsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`: Deletes the specified Azure Firewall.
- `AzureFirewallsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}`: Updates tags for an Azure Firewall resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-azurefirewall-2019-08-01-swagger/`.
