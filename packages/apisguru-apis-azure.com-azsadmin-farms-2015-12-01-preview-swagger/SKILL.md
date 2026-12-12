---
name: apisguru-apis-azure-com-azsadmin-farms-2015-12-01-preview-88729
description: Call the StorageManagementClient API (version 2015-12-01-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-farms-2015-12-01-preview-swagger. Use when a task mentions StorageManagementClient or operations such as FarmsList, FarmsGet, FarmsCreate.
---

# StorageManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StorageManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-farms-2015-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-farms-2015-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `FarmsList` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms`: Returns a list of all storage farms.
- `FarmsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}`: Returns the Storage properties and settings for a specified storage farm.
- `FarmsCreate` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}`: Create a new storage farm.
- `FarmsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}`: Update an existing storage farm.
- `FarmsListMetricDefinitions` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/metricdefinitions`: Returns a list of metric definitions for a storage farm.
- `FarmsListMetrics` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/metrics`: Returns a list of storage farm metrics.
- `FarmsStartGarbageCollection` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/ondemandgc`: Start garbage collection on deleted storage objects.
- `FarmsGetGarbageCollectionState` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/operationresults/{operationId}`: Returns the state of the garbage collection job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-farms-2015-12-01-preview-swagger/`.
