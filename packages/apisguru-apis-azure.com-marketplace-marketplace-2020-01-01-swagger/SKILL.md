---
name: apisguru-apis-azure-com-marketplace-marketplace-2020-01-01-525ac
description: Call the Marketplace RP Service API (version 2020-01-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-marketplace-marketplace-2020-01-01-swagger. Use when a task mentions Marketplace RP Service or operations such as OperationsList, PrivateStoreList, PrivateStoreGet.
---

# Marketplace RP Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Marketplace RP Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-marketplace-marketplace-2020-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-marketplace-marketplace-2020-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `OperationsList` — `GET /providers/Microsoft.Marketplace/operations`: Lists all of the available Microsoft.Marketplace REST API operations.
- `PrivateStoreList` — `GET /providers/Microsoft.Marketplace/privateStores`: Gets the list of available private stores
- `PrivateStoreGet` — `GET /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}`: Get information about the private store
- `PrivateStoreCreateOrUpdate` — `PUT /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}`: Changes private store properties
- `PrivateStoreDelete` — `DELETE /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}`: Deletes the private store.
- `PrivateStoreOffersList` — `GET /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers`: Get a list of all private offers in the given private store
- `PrivateStoreOfferGet` — `GET /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}`: Gets information about a specific offer.
- `PrivateStoreOfferCreateOrUpdate` — `PUT /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}`: Update or add an offer to the default collection of the private store.
- `PrivateStoreOfferDelete` — `DELETE /providers/Microsoft.Marketplace/privateStores/{PrivateStoreId}/offers/{OfferId}`: Deletes an offer from the given private store.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-marketplace-marketplace-2020-01-01-swagger/`.
