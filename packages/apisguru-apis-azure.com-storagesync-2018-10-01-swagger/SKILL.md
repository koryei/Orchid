---
name: apisguru-apis-azure-com-storagesync-2018-10-01-swagger
description: Call the Microsoft Storage Sync API (version 2018-10-01, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-storagesync-2018-10-01-swagger. Use when a task mentions Microsoft Storage Sync, Azure File Sync, sync groups, cloud endpoints, server endpoints or registered servers.
---

# Microsoft Storage Sync

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about the Microsoft Storage Sync (Azure File Sync) management API and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here, each backed by a real operation:

- "list the Storage Sync services in my subscription" → `storageSyncServicesListBySubscription` / `storage_sync_services_list_by_subscription`
- "is this Storage Sync service name free?" → `storageSyncServicesCheckNameAvailability` / `storage_sync_services_check_name_availability`
- "list the sync groups of a Storage Sync service" → `syncGroupsListByStorageSyncService` / `sync_groups_list_by_storage_sync_service`
- "create a sync group" → `syncGroupsCreate` / `sync_groups_create`
- "list the cloud endpoints in a sync group" → `cloudEndpointsListBySyncGroup` / `cloud_endpoints_list_by_sync_group`
- "back up an Azure file share through a cloud endpoint" → `cloudEndpointsPreBackup` then `cloudEndpointsPostBackup` / `cloud_endpoints_pre_backup`, `cloud_endpoints_post_backup`
- "restore an Azure file share" → `cloudEndpointsPreRestore` then `cloudEndpointsPostRestore` / `cloud_endpoints_pre_restore`, `cloud_endpoints_post_restore`
- "which servers are registered with this service?" → `registeredServersListByStorageSyncService` / `registered_servers_list_by_storage_sync_service`
- "roll over a registered server certificate" → `registeredServersTriggerRollover` / `registered_servers_trigger_rollover`
- "recall tiered files to a server" → `serverEndpointsRecallAction` / `server_endpoints_recall_action`
- "abort a running workflow" → `workflowsAbort` / `workflows_abort`

Do not use it for Azure Storage accounts or Azure Files data-plane calls; this API only manages Storage Sync resources.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-storagesync-2018-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and each operation has a typed method on `OrchidClient`.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-storagesync-2018-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are the operation ids in snake case (for example `Operations_List` becomes `operations_list`).
3. Base URL: `https://management.azure.com`.
4. Authentication: an OAuth 2.0 bearer token from Azure AD (`azure_auth` in the spec). Pass it as `accessToken` to the client, or use `TokenManager` and `createAuthenticatedFetch` from `src/auth.ts` to refresh it.

## Operations (35)

Every operation in the OpenAPI document is covered. The full table with paths is in [`README.md`](README.md); these are the groups:

- Storage Sync services: list by subscription or resource group, get, create, update, delete, check name availability.
- Registered servers: list, get, create, delete, trigger certificate rollover.
- Sync groups: list, get, create, delete.
- Cloud endpoints: list, get, create, delete, pre/post backup, pre/post restore, restore heartbeat.
- Server endpoints: list, get, create, update, delete, recall action.
- Workflows: list, get, abort.
- Operations: list the provider's operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storagesync-2018-10-01-swagger/`.
