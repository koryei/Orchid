---
name: apisguru-apis-azure-com-cdn-cdnwebapplicationfirewall-2019-e4356
description: Call the Azure CDN WebApplicationFirewallManagement API (version 2019-06-15-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cdn-cdnwebapplicationfirewall-2019-06-15-preview-swagger. Use when a task mentions Azure CDN WebApplicationFirewallManagement or operations such as ManagedRuleSetsList, PoliciesList, PoliciesGet.
---

# Azure CDN WebApplicationFirewallManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure CDN WebApplicationFirewallManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cdn-cdnwebapplicationfirewall-2019-06-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cdn-cdnwebapplicationfirewall-2019-06-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `ManagedRuleSetsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/CdnWebApplicationFirewallManagedRuleSets`: Lists all available managed rule sets.
- `PoliciesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies`: Lists all of the protection policies within a resource group.
- `PoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}`: Retrieve protection policy with specified name within a resource group.
- `PoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}`: Create or update policy with specified rule set name within a resource group.
- `PoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}`: Deletes Policy
- `PoliciesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}`: Update an existing CdnWebApplicationFirewallPolicy with the specified policy name under the…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cdn-cdnwebapplicationfirewall-2019-06-15-preview-swagger/`.
