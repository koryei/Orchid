---
name: apisguru-apis-azure-com-mediaservices-media-2015-10-01-swagger
description: Call the MediaServicesManagementClient API (version 2015-10-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mediaservices-media-2015-10-01-swagger. Use when a task mentions MediaServicesManagementClient or operations such as OperationsList, MediaServiceCheckNameAvailability, MediaServiceListByResourceGroup.
---

# MediaServicesManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MediaServicesManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-mediaservices-media-2015-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-mediaservices-media-2015-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `OperationsList` — `GET /providers/Microsoft.Media/operations`: Lists all of the available Media Services REST API operations.
- `MediaServiceCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/CheckNameAvailability`: Checks whether the Media Service resource name is available.
- `MediaServiceListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices`: Lists all of the Media Services in a resource group.
- `MediaServiceGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}`: Gets a Media Service.
- `MediaServiceCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}`: Creates a Media Service.
- `MediaServiceDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}`: Deletes a Media Service.
- `MediaServiceUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}`: Updates a Media Service.
- `MediaServiceListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/listKeys`: Lists the keys for a Media Service.
- `MediaServiceRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/regenerateKey`: Regenerates a primary or secondary key for a Media Service.
- `MediaServiceSyncStorageKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/syncStorageKeys`: Synchronizes storage account keys for a storage account associated with the Media Service account.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-mediaservices-media-2015-10-01-swagger/`.
