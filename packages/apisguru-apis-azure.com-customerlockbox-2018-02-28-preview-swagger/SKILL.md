---
name: apisguru-apis-azure-com-customerlockbox-2018-02-28-preview-6ca60
description: Call the Customer Lockbox API (version 2018-02-28-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-customerlockbox-2018-02-28-preview-swagger. Use when a task mentions Customer Lockbox or operations such as OperationsList, RequestsList, RequestsGet.
---

# Customer Lockbox

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Customer Lockbox API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-customerlockbox-2018-02-28-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-customerlockbox-2018-02-28-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `OperationsList` — `GET /providers/Microsoft.CustomerLockbox/operations`: Lists all the available REST API operations.
- `RequestsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests`: Lists all of the Lockbox requests in the given subscription.
- `RequestsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}`: Get Customer Lockbox request
- `RequestsUpdateStatus` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}/UpdateApproval`: Update Customer Lockbox request approval status API

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-customerlockbox-2018-02-28-preview-swagger/`.
