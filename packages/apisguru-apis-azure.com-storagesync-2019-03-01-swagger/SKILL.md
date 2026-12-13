---
name: apisguru-apis-azure-com-storagesync-2019-03-01-swagger
description: Call the Microsoft Storage Sync API (version 2019-03-01, 37 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storagesync-2019-03-01-swagger. Use when a task mentions Microsoft Storage Sync or operations such as OperationsList, StorageSyncServicesCheckNameAvailability, StorageSyncServicesListBySubscription.
---

# Microsoft Storage Sync

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Microsoft Storage Sync API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when a request sounds like one of these. Each one maps
to a real operation in `src/client.ts`.

- "List the Storage Sync operations the resource provider supports." → `operationsList`
- "Is this Storage Sync Service name available in westus?" → `storageSyncServicesCheckNameAvailability`
- "Show every Storage Sync Service in my subscription." → `storageSyncServicesListBySubscription`
- "Show the Storage Sync Services in this resource group." → `storageSyncServicesListByResourceGroup`
- "Get / create / patch / delete the Storage Sync Service named X." → `storageSyncServicesGet`, `storageSyncServicesCreate`, `storageSyncServicesUpdate`, `storageSyncServicesDelete`
- "Which servers are registered with this Storage Sync Service?" → `registeredServersListByStorageSyncService`
- "Register a new server" / "remove the registered server" → `registeredServersCreate`, `registeredServersDelete`
- "Roll over the server certificate." → `registeredServersTriggerRollover`
- "Create a sync group" / "delete the sync group" → `syncGroupsCreate`, `syncGroupsDelete`
- "Add an Azure file share as a cloud endpoint." → `cloudEndpointsCreate`
- "Back up the cloud endpoint" / "restore the cloud endpoint" → `cloudEndpointsPreBackup`, `cloudEndpointsPostBackup`, `cloudEndpointsPreRestore`, `cloudEndpointsPostRestore`
- "Send a restore heartbeat." → `cloudEndpointsRestoreHeartbeat`
- "Detect changes on the Azure file share." → `cloudEndpointsTriggerChangeDetection`
- "Create a server endpoint for this local folder." → `serverEndpointsCreate`
- "Recall files to the server endpoint." → `serverEndpointsRecallAction`
- "List the workflows" / "abort the workflow" → `workflowsListByStorageSyncService`, `workflowsAbort`
- "What is the status of this workflow operation?" → `operationStatusGet`

For MCP, the same actions are tool names in snake_case, for example
`storage_sync_services_get`, `sync_groups_create`,
`cloud_endpoints_post_backup` and `workflows_abort`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storagesync-2019-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and the `OrchidClient` class has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storagesync-2019-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azure_auth`, scope `user_impersonation`). Pass the bearer token as `accessToken` when you construct the client.
5. Every request sends `api-version=2019-03-01` unless you override it with `apiVersion`.

## Operations (25 of 37 shown)

- `OperationsList` — `GET /providers/Microsoft.StorageSync/operations`: Lists all of the available Storage Sync Rest API operations.
- `StorageSyncServicesCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`: Check the give namespace name availability.
- `StorageSyncServicesListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`: Get a StorageSyncService list by subscription.
- `OperationStatusGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`: Get Operation status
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

The remaining 12 operations (pre/post restore, change detection, server
endpoints, workflows) follow the same pattern; the full table is in
[`README.md`](README.md) and `SDK_ENDPOINTS` lists all 37.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storagesync-2019-03-01-swagger/`.
