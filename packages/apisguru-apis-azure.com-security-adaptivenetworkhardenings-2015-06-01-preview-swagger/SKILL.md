---
name: apisguru-apis-azure-com-security-adaptivenetworkhardenings-b96e2
description: Call the Security Center API (version 2015-06-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-adaptivenetworkhardenings-2015-06-01-preview-swagger. Use when a task mentions Security Center or operations such as AdaptiveNetworkHardeningsListByExtendedResource, AdaptiveNetworkHardeningsGet, AdaptiveNetworkHardeningsEnforce.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-adaptivenetworkhardenings-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-adaptivenetworkhardenings-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `AdaptiveNetworkHardeningsListByExtendedResource` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings`: Gets a list of Adaptive Network Hardenings resources in scope of an extended resource.
- `AdaptiveNetworkHardeningsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings/{adaptiveNetworkHardeningResourceName}`: Gets a single Adaptive Network Hardening resource
- `AdaptiveNetworkHardeningsEnforce` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{resourceNamespace}/{resourceType}/{resourceName}/providers/Microsoft.Security/adaptiveNetworkHardenings/{adaptiveNetworkHardeningResourceName}/{adaptiveNetworkHardeningEnforceAction}`: Enforces the given rules on the NSG(s) listed in the request

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-adaptivenetworkhardenings-2015-06-01-preview-swagger/`.
