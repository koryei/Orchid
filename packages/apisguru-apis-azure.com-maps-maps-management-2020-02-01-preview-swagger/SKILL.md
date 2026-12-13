---
name: apisguru-apis-azure-com-maps-maps-management-2020-02-01-pr-05f06
description: Call the Azure Maps Resource Provider API (version 2020-02-01-preview, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-maps-maps-management-2020-02-01-preview-swagger. Use when a task mentions Azure Maps Resource Provider or operations such as MapsListOperations, AccountsListBySubscription, AccountsListByResourceGroup.
---

# Azure Maps Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Maps Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-maps-maps-management-2020-02-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-maps-maps-management-2020-02-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (14)

- `MapsListOperations` — `GET /providers/Microsoft.Maps/operations`: List operations available for the Maps Resource Provider
- `AccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts`: Get all Maps Accounts in a Subscription
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts`: Get all Maps Accounts in a Resource Group
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Get a Maps Account.
- `AccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Create or update a Maps Account.
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Delete a Maps Account.
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}`: Updates a Maps Account.
- `AccountsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/listKeys`: Get the keys to use with the Maps APIs.
- `PrivateAtlasesListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases`: Get all Private Atlas instances for an Azure Map Account
- `PrivateAtlasesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}`: Get a Private Atlas resource.
- `PrivateAtlasesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}`: Create or update a Private Atlas resource.
- `PrivateAtlasesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}`: Delete a Private Atlas resource.
- `PrivateAtlasesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/privateAtlases/{privateAtlasName}`: Updates the Private Atlas resource.
- `AccountsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/regenerateKey`: Regenerate either the primary or secondary key for use with the Maps APIs.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-maps-maps-management-2020-02-01-preview-swagger/`.
