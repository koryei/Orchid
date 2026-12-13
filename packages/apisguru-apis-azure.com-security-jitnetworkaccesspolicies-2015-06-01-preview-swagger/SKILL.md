---
name: apisguru-apis-azure-com-security-jitnetworkaccesspolicies-ddbcb
description: Call the Security Center API (version 2015-06-01-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-jitnetworkaccesspolicies-2015-06-01-preview-swagger. Use when a task mentions Security Center or operations such as JitNetworkAccessPoliciesList, JitNetworkAccessPoliciesListByRegion, JitNetworkAccessPoliciesListByResourceGroup.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-jitnetworkaccesspolicies-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-jitnetworkaccesspolicies-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `JitNetworkAccessPoliciesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies`: Policies for protecting resources using Just-in-Time access control.
- `JitNetworkAccessPoliciesListByRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies`: Policies for protecting resources using Just-in-Time access control for the subscription, location
- `JitNetworkAccessPoliciesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies`: Policies for protecting resources using Just-in-Time access control for the subscription, location
- `JitNetworkAccessPoliciesListByResourceGroupAndRegion` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies`: Policies for protecting resources using Just-in-Time access control for the subscription, location
- `JitNetworkAccessPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`: Policies for protecting resources using Just-in-Time access control for the subscription, location
- `JitNetworkAccessPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`: Create a policy for protecting resources using Just-in-Time access control
- `JitNetworkAccessPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`: Delete a Just-in-Time access control policy.
- `JitNetworkAccessPoliciesInitiate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}`: Initiate a JIT access from a specific Just-in-Time policy configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-jitnetworkaccesspolicies-2015-06-01-preview-swagger/`.
