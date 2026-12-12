---
name: apisguru-apis-azure-com-azsadmin-commerce-2015-06-01-previ-5edb9
description: Call the CommerceManagementClient API (version 2015-06-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-commerce-2015-06-01-preview-swagger. Use when a task mentions CommerceManagementClient or operations such as OperationsList, SubscriberUsageAggregatesList, UpdateEncryption.
---

# CommerceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CommerceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-commerce-2015-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-commerce-2015-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `OperationsList` — `GET /providers/Microsoft.Commerce.Admin/operations`: Returns the list of supported REST operations.
- `SubscriberUsageAggregatesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Commerce.Admin/subscriberUsageAggregates`: Gets a collection of SubscriberUsageAggregates, which are UsageAggregates from users.
- `UpdateEncryption` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Commerce.Admin/updateEncryption`: Update the encryption.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-commerce-2015-06-01-preview-swagger/`.
