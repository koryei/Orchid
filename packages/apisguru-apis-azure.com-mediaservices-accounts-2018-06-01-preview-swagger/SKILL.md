---
name: apisguru-apis-azure-com-mediaservices-accounts-2018-06-01-71f8d
description: Call the Azure Media Services API (version 2018-06-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mediaservices-accounts-2018-06-01-preview-swagger. Use when a task mentions Azure Media Services or operations such as OperationsList, LocationsCheckNameAvailability, MediaservicesListBySubscription.
---

# Azure Media Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Media Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mediaservices-accounts-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mediaservices-accounts-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `OperationsList` — `GET /providers/Microsoft.Media/operations`: List Operations
- `LocationsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability`: Check Name Availability
- `MediaservicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices`: List Media Services accounts
- `MediaservicesGetBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}`: Get a Media Services account
- `MediaservicesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices`: List Media Services accounts
- `MediaservicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`: Get a Media Services account
- `MediaservicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`: Create or update a Media Services account
- `MediaservicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`: Delete a Media Services account.
- `MediaservicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`: Update a Media Services account
- `MediaservicesSyncStorageKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys`: Synchronizes Storage Account Keys

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mediaservices-accounts-2018-06-01-preview-swagger/`.
