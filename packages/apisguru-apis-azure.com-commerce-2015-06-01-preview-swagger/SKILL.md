---
name: apisguru-apis-azure-com-commerce-2015-06-01-preview-swagger
description: Call the UsageManagementClient API (version 2015-06-01-preview, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-commerce-2015-06-01-preview-swagger. Use when a task mentions UsageManagementClient or operations such as RateCardGet, UsageAggregatesList.
---

# UsageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the UsageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-commerce-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-commerce-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `RateCardGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Commerce/RateCard`: Enables you to query for the resource/meter metadata and related prices used in a given…
- `UsageAggregatesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Commerce/UsageAggregates`: Query aggregated Azure subscription consumption data for a date range.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-commerce-2015-06-01-preview-swagger/`.
