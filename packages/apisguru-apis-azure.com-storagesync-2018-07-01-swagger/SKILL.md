---
name: apisguru-apis-azure-com-storagesync-2018-07-01-swagger
description: Call the Microsoft Storage Sync API (version 2018-07-01, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storagesync-2018-07-01-swagger. Use when a task mentions Microsoft Storage Sync or operations such as Operations_List, StorageSyncServices_CheckNameAvailability, StorageSyncServices_ListBySubscription.
---

# Microsoft Storage Sync

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Microsoft Storage Sync API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the Storage Sync services in my Azure subscription" or "…in resource group X" (`listStorageSyncServicesBySubscription`, `listStorageSyncServicesByResourceGroup`).
- "Is the name `my-sync-service` free in westus?" (`checkNameAvailability`).
- "Show the registered servers of this Storage Sync service" (`listRegisteredServers`).
- "Create a sync group" / "delete this sync group" (`createSyncGroup`, `deleteSyncGroup`).
- "Add a cloud endpoint for an Azure file share" (`createCloudEndpoint`).
- "Back up or restore a cloud endpoint" (`preBackup`, `postBackup`, `preRestore`, `postRestore`, `restoreHeartbeat`).
- "Recall files to a server endpoint" (`recallAction`).
- "List the workflows of this service and abort one" (`listWorkflows`, `getWorkflow`, `abortWorkflow`).

Through MCP, the same actions are tools such as `storage_sync_services_list_by_subscription`, `sync_groups_create`, `cloud_endpoints_post_restore` and `workflows_abort`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storagesync-2018-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id) and `StorageSyncClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storagesync-2018-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` returns a server with `listTools()` and `callTool(name, input)`.
3. Base URL: `https://management.azure.com`. Every request carries the `api-version` query parameter (`2018-07-01` by default).
4. Authentication: OAuth 2.0 (`azure_auth`). Pass a bearer token as `new StorageSyncClient({ token })`; it is sent as `Authorization: Bearer <token>`.

## Operations (25 of 35 shown)

- `OperationsList` — `GET /providers/Microsoft.StorageSync/operations`: Lists all of the available Storage Sync Rest API operations.
- `StorageSyncServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`: Check the give namespace name availability.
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
- `RegisteredServerstriggerRollover` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}/triggerRollover`: Triggers Server certificate rollover.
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

The full list is in `SDK_ENDPOINTS` (35 entries), including the server endpoint, workflow and restore-heartbeat operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storagesync-2018-07-01-swagger/`.
