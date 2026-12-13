---
name: apisguru-apis-azure-com-marketplace-marketplace-2019-12-01-15f7d
description: Call the Marketplace RP Service API (version 2019-12-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-marketplace-marketplace-2019-12-01-swagger. Use when a task mentions Marketplace RP Service or operations such as OperationsList, PrivateStoreClientGet.
---

# Marketplace RP Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Marketplace RP Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-marketplace-marketplace-2019-12-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-marketplace-marketplace-2019-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `OperationsList` — `GET /providers/Microsoft.Marketplace/operations`: Lists all of the available Microsoft.Marketplace REST API operations.
- `PrivateStoreClientGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Marketplace/privateStoreClient/isPrivateClient`: Check if client is private or not.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-marketplace-marketplace-2019-12-01-swagger/`.
