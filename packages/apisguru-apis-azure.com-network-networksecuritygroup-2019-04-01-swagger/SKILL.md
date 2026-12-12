---
name: apisguru-apis-azure-com-network-networksecuritygroup-2019-67d75
description: Call the NetworkManagementClient API (version 2019-04-01, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networksecuritygroup-2019-04-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkSecurityGroupsListAll, NetworkSecurityGroupsList, NetworkSecurityGroupsGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-networksecuritygroup-2019-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-networksecuritygroup-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (12)

- `NetworkSecurityGroupsListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`: Gets all network security groups in a subscription.
- `NetworkSecurityGroupsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`: Gets all network security groups in a resource group.
- `NetworkSecurityGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`: Gets the specified network security group.
- `NetworkSecurityGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`: Creates or updates a network security group in the specified resource group.
- `NetworkSecurityGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`: Deletes the specified network security group.
- `NetworkSecurityGroupsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`: Updates a network security group tags.
- `DefaultSecurityRulesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules`: Gets all default security rules in a network security group.
- `DefaultSecurityRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`: Get the specified default network security rule.
- `SecurityRulesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules`: Gets all security rules in a network security group.
- `SecurityRulesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`: Get the specified network security rule.
- `SecurityRulesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`: Creates or updates a security rule in the specified network security group.
- `SecurityRulesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`: Deletes the specified network security rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networksecuritygroup-2019-04-01-swagger/`.
