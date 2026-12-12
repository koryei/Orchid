---
name: apisguru-apis-azure-com-applicationinsights-componentapike-05a51
description: Call the ApplicationInsightsManagementClient API (version 2015-05-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-applicationinsights-componentapikeysapi-2015-05-01-swagger. Use when a task mentions ApplicationInsightsManagementClient or operations such as APIKeysGet, APIKeysDelete, APIKeysList.
---

# ApplicationInsightsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApplicationInsightsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-applicationinsights-componentapikeys_api-2015-05-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-applicationinsights-componentapikeys_api-2015-05-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `APIKeysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/APIKeys/{keyId}`: Get the API Key for this key id.
- `APIKeysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/APIKeys/{keyId}`: Delete an API Key of an Application Insights component.
- `APIKeysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ApiKeys`: Gets a list of API keys of an Application Insights component.
- `APIKeysCreate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ApiKeys`: Create an API Key of an Application Insights component.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-applicationinsights-componentapikeys_api-2015-05-01-swagger/`.
