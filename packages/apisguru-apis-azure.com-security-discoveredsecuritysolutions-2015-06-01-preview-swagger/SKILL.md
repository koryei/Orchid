---
name: apisguru-apis-azure-com-security-discoveredsecuritysolutio-28f26
description: Call the Security Center API (version 2015-06-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-discoveredsecuritysolutions-2015-06-01-preview-swagger. Use when a task mentions Security Center or operations such as DiscoveredSecuritySolutionsList, DiscoveredSecuritySolutionsListByHomeRegion, DiscoveredSecuritySolutionsGet.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-discoveredsecuritysolutions-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-discoveredsecuritysolutions-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `DiscoveredSecuritySolutionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions`: Gets a list of discovered Security Solutions for the subscription.
- `DiscoveredSecuritySolutionsListByHomeRegion` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions`: Gets a list of discovered Security Solutions for the subscription and location.
- `DiscoveredSecuritySolutionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions/{discoveredSecuritySolutionName}`: Gets a specific discovered Security Solution.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-discoveredsecuritysolutions-2015-06-01-preview-swagger/`.
