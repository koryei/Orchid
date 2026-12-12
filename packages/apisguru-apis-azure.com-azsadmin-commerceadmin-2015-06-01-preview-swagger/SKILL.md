---
name: apisguru-apis-azure-com-azsadmin-commerceadmin-2015-06-01-7734b
description: Call the CommerceManagementClient API (version 2015-06-01-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-commerceadmin-2015-06-01-preview-swagger. Use when a task mentions CommerceManagementClient or operations such as SubscriberUsageAggregatesList.
---

# CommerceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CommerceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-commerceadmin-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-commerceadmin-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `SubscriberUsageAggregatesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Commerce/subscriberUsageAggregates`: Gets a collection of SubscriberUsageAggregates, which are UsageAggregates from direct tenants.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-commerceadmin-2015-06-01-preview-swagger/`.
