---
name: apisguru-apis-azure-com-maps-maps-management-2017-01-01-pr-3602f
description: Call the Azure Maps Resource Provider API (version 2017-01-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-maps-maps-management-2017-01-01-preview-swagger. Use when a task mentions Azure Maps Resource Provider or operations such as AccountsListOperations, AccountsListBySubscription, AccountsMove.
---

# Azure Maps Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Maps Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-maps-maps-management-2017-01-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-maps-maps-management-2017-01-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `AccountsListOperations` — `GET /providers/Microsoft.Maps/operations`: List operations available for the Maps Resource Provider
- `AccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts`: Get all Maps Accounts in a Subscription
- `AccountsMove` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources`: Moves Maps Accounts from one ResourceGroup (or Subscription) to another
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts`: Get all Maps Accounts in a Resource Group
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Get a Maps Account.
- `AccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Create or update a Maps Account.
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Delete a Maps Account.
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Updates a Maps Account.
- `AccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/listKeys`: Get the keys to use with the Maps APIs.
- `AccountsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/regenerateKey`: Regenerate either the primary or secondary key for use with the Maps APIs.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-maps-maps-management-2017-01-01-preview-swagger/`.
