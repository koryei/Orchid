---
name: apisguru-apis-azure-com-web-provider-2016-03-01-swagger
description: Call the Provider API Client API (version 2016-03-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-provider-2016-03-01-swagger. Use when a task mentions Provider API Client or operations such as ProviderGetAvailableStacks, ProviderListOperations, ProviderGetAvailableStacksOnPrem.
---

# Provider API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Provider API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-provider-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-provider-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `ProviderGetAvailableStacks` — `GET /providers/Microsoft.Web/availableStacks`: Get available application frameworks and their versions
- `ProviderListOperations` — `GET /providers/Microsoft.Web/operations`: Gets all available operations for the Microsoft.Web resource provider. Also exposes resource…
- `ProviderGetAvailableStacksOnPrem` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks`: Get available application frameworks and their versions

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-provider-2016-03-01-swagger/`.
