---
name: apisguru-apis-azure-com-storagesync-2017-06-05-preview-swagger
description: Call the Microsoft Storage Sync API (version 2017-06-05-preview, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger. Use when a task mentions Microsoft Storage Sync or operations such as OperationsList, StorageSyncServicesListBySubscription, StorageSyncServicesListByResourceGroup.
---

# Microsoft Storage Sync

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Microsoft Storage Sync API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 32 shown)

- `OperationsList` — `GET /providers/Microsoft.StorageSync/operations`: Lists all of the available Storage Sync Rest API operations.
- `StorageSyncServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`: Get a StorageSyncService list by subscription.
- `StorageSyncServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`: Get a StorageSyncService list by Resource group name.
- `StorageSyncServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`: Get a given StorageSyncService.
- `StorageSyncServicesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`: Create a new StorageSyncService.
- `StorageSyncServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`: Delete a given StorageSyncService.
- `StorageSyncServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`: Patch a given StorageSyncService.
- `RegisteredServersListByStorageSyncService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers`: Get a given registered server list.
- `RegisteredServersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}`: Get a given registered server.
- `RegisteredServersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}`: Add a new registered server.
- `RegisteredServersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}`: Delete the given registered server.
- `SyncGroupsListByStorageSyncService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups`: Get a SyncGroup List.
- `SyncGroupsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}`: Get a given SyncGroup.
- `SyncGroupsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}`: Create a new SyncGroup.
- `SyncGroupsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}`: Delete a given SyncGroup.
- `CloudEndpointsListBySyncGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints`: Get a CloudEndpoint List.
- `CloudEndpointsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}`: Get a given CloudEndpoint.
- `CloudEndpointsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}`: Create a new CloudEndpoint.
- `CloudEndpointsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}`: Delete a given CloudEndpoint.
- `CloudEndpointsPostBackup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postbackup`: Post Backup a given CloudEndpoint.
- `CloudEndpointsPostRestore` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postrestore`: Post Restore a given CloudEndpoint.
- `CloudEndpointsPreBackup` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prebackup`: Pre Backup a given CloudEndpoint.
- `CloudEndpointsPreRestore` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prerestore`: Pre Restore a given CloudEndpoint.
- `CloudEndpointsRestoreHeatbeat` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/restoreheartbeat`: Restore Heartbeat a given CloudEndpoint.
- `ServerEndpointsListBySyncGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints`: Get a ServerEndpoint list.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger/`.
