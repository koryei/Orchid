---
name: apisguru-apis-azure-com-network-firewallpolicy-2019-08-01-438ee
description: Call the NetworkManagementClient API (version 2019-08-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-firewallpolicy-2019-08-01-swagger. Use when a task mentions NetworkManagementClient or operations such as FirewallPoliciesListAll, FirewallPoliciesList, FirewallPoliciesGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-firewallpolicy-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-firewallpolicy-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `FirewallPoliciesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies`: Gets all the Firewall Policies in a subscription.
- `FirewallPoliciesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies`: Lists all Firewall Policies in a resource group.
- `FirewallPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}`: Gets the specified Firewall Policy.
- `FirewallPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}`: Creates or updates the specified Firewall Policy.
- `FirewallPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}`: Deletes the specified Firewall Policy.
- `FirewallPoliciesUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}`: Updates a Firewall Policy Tags.
- `FirewallPolicyRuleGroupsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups`: Lists all FirewallPolicyRuleGroups in a FirewallPolicy resource.
- `FirewallPolicyRuleGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}`: Gets the specified FirewallPolicyRuleGroup.
- `FirewallPolicyRuleGroupsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}`: Creates or updates the specified FirewallPolicyRuleGroup.
- `FirewallPolicyRuleGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}`: Deletes the specified FirewallPolicyRuleGroup.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-firewallpolicy-2019-08-01-swagger/`.
