---
name: apisguru-apis-azure-com-storagecache-2019-08-01-preview-swagger
description: Call the Storage Cache Mgmt Client API (version 2019-08-01-preview, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storagecache-2019-08-01-preview-swagger. Use when a task mentions Storage Cache Mgmt Client or operations such as OperationsList, CachesList, SkusList.
---

# Storage Cache Mgmt Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Storage Cache Mgmt Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storagecache-2019-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storagecache-2019-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `OperationsList` — `GET /providers/Microsoft.StorageCache/operations`: Lists all of the available RP operations.
- `CachesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches`: Returns all Caches the user has access to under a subscription.
- `SkusList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus`: Get the list of StorageCache.Cache SKUs available to this subscription.
- `UsageModelsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels`: Get the list of cache Usage Models available to this subscription.
- `CachesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches`: Returns all Caches the user has access to under a resource group and subscription.
- `CachesGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}`: Returns a Cache.
- `CachesCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}`: Create/update a Cache instance.
- `CachesDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}`: Schedules a Cache for deletion.
- `CachesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}`: Update a Cache instance.
- `CachesFlush` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/flush`: Tells a cache to write all dirty data to the StorageTarget(s).
- `CachesStart` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/start`: Tells a Stopped state cache to transition to Active state.
- `CachesStop` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/stop`: Tells an Active cache to transition to Stopped state.
- `StorageTargetsListByCache` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets`: Returns the StorageTargets for this cache in the subscription and resource group.
- `StorageTargetsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}`: Returns a storage target from a cache.
- `StorageTargetsCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}`: Create/update a storage target.
- `StorageTargetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}`: Removes a storage target from a cache.
- `StorageTargetsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}`: Update a storage target.
- `CachesUpgradeFirmware` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/upgrade`: Tells a cache to upgrade its firmware.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storagecache-2019-08-01-preview-swagger/`.
