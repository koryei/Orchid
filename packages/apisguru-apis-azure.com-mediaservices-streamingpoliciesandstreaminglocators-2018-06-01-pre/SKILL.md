---
name: apisguru-apis-azure-com-mediaservices-streamingpoliciesand-13944
description: Call the Azure Media Services API (version 2018-06-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-06-01-pre. Use when a task mentions Azure Media Services or operations such as StreamingLocatorsList, StreamingLocatorsGet, StreamingLocatorsCreate.
---

# Azure Media Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Media Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-06-01-pre/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-06-01-pre/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `StreamingLocatorsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators`: List Streaming Locators
- `StreamingLocatorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}`: Get a Streaming Locator
- `StreamingLocatorsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}`: Create a Streaming Locator
- `StreamingLocatorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}`: Delete a Streaming Locator
- `StreamingLocatorsListContentKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}/listContentKeys`: List Content Keys
- `StreamingLocatorsListPaths` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators/{streamingLocatorName}/listPaths`: List Paths
- `StreamingPoliciesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies`: List Streaming Policies
- `StreamingPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies/{streamingPolicyName}`: Get a Streaming Policy
- `StreamingPoliciesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies/{streamingPolicyName}`: Create a Streaming Policy
- `StreamingPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies/{streamingPolicyName}`: Delete a Streaming Policy

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-06-01-pre/`.
