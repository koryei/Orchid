---
name: apisguru-apis-azure-com-subscription-operations-2018-03-01-a1fc5
description: Call the SubscriptionClient API (version 2018-03-01-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-subscription-operations-2018-03-01-preview-swagger. Use when a task mentions SubscriptionClient or operations such as OperationsList.
---

# SubscriptionClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SubscriptionClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-subscription-operations-2018-03-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-subscription-operations-2018-03-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `OperationsList` — `GET /providers/Microsoft.Subscription/operations`: Lists all of the available Microsoft.Subscription API operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-subscription-operations-2018-03-01-preview-swagger/`.
