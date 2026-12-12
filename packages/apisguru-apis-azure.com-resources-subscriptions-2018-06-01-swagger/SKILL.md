---
name: apisguru-apis-azure-com-resources-subscriptions-2018-06-01-159b3
description: Call the SubscriptionClient API (version 2018-06-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-resources-subscriptions-2018-06-01-swagger. Use when a task mentions SubscriptionClient or operations such as OperationsList, SubscriptionsList, SubscriptionsGet.
---

# SubscriptionClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SubscriptionClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-resources-subscriptions-2018-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-resources-subscriptions-2018-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (5)

- `OperationsList` — `GET /providers/Microsoft.Resources/operations`: Lists all of the available Microsoft.Resources REST API operations.
- `SubscriptionsList` — `GET /subscriptions`: Gets all subscriptions for a tenant.
- `SubscriptionsGet` — `GET /subscriptions/{subscriptionId}`: Gets details about a specified subscription.
- `SubscriptionsListLocations` — `GET /subscriptions/{subscriptionId}/locations`: Gets all available geo-locations.
- `TenantsList` — `GET /tenants`: Gets the tenants for your account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-resources-subscriptions-2018-06-01-swagger/`.
