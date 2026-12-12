---
name: apisguru-apis-azure-com-frontdoor-webapplicationfirewall-2-ad437
description: Call the WebApplicationFirewallManagement API (version 2019-10-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-10-01-swagger. Use when a task mentions WebApplicationFirewallManagement or operations such as ManagedRuleSetsList, PoliciesList, PoliciesGet.
---

# WebApplicationFirewallManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the WebApplicationFirewallManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `ManagedRuleSetsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets`: Lists all available managed rule sets.
- `PoliciesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies`: Lists all of the protection policies within a resource group.
- `PoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}`: Retrieve protection policy with specified name within a resource group.
- `PoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}`: Create or update policy with specified rule set name within a resource group.
- `PoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}`: Deletes Policy

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-10-01-swagger/`.
