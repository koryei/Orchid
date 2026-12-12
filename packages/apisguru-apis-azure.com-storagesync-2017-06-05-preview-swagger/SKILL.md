---
name: apisguru-apis-azure-com-storagesync-2017-06-05-preview-swagger
description: Call the Microsoft Storage Sync (Azure File Sync) management API, version 2017-06-05-preview, from TypeScript with the zero-dependency Orchid SDK or through MCP tools. Use it to list, create, update or delete Storage Sync services, registered servers, sync groups, cloud endpoints, server endpoints and workflows in an Azure subscription.
---

# Microsoft Storage Sync

## When to use this

Use this package when a task is about Azure Storage Sync (also called Azure File Sync) and you need to talk to its management API instead of writing HTTP calls by hand.
Typical triggers:

- "List the Storage Sync services in my subscription or resource group."
- "Create, patch or delete a Storage Sync service named ..."
- "Which servers are registered with my Storage Sync service?"
- "Register a server, or remove one by server id."
- "List the sync groups of a service, or create a new sync group."
- "Show the cloud endpoints of a sync group and back one up or restore one."
- "Run a pre-backup or post-backup, or a pre-restore or post-restore, on a cloud endpoint."
- "Send a restore heartbeat for a cloud endpoint."
- "List the server endpoints, create one, patch one, recall one, or delete one."
- "Check a workflow and abort it if it is stuck."

Do not use it for Azure Blob Storage, Azure Files data-plane calls, or any API outside the `Microsoft.StorageSync` resource provider.

## How to use it

1. SDK: the client lives in `src/client.ts` as `StorageSyncClient`. Build it with `createClient(options)` or `new StorageSyncClient(options)`. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`, and `src/index.ts` re-exports the client and the request and response types.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema, and `createMcpServer(client)` returns a server with `listTools()` and `callTool(name, input)`.
3. Base URL: `https://management.azure.com`. The client appends `api-version=2017-06-05-preview` to every request.
4. Authentication: OAuth 2.0. Pass `token` (an Azure Resource Manager bearer token) or a `tokenProvider(context)` callback that returns one. The client retries a `401` once with a fresh token and shares one in-flight refresh between concurrent calls.

```ts
import { createClient, MCP_TOOLS } from "@orchid/apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger";

const client = createClient({ token: process.env.AZURE_ACCESS_TOKEN });
const services = await client.listStorageSyncServicesByResourceGroup(subscriptionId, resourceGroupName);
console.log(services.value?.length, MCP_TOOLS.length);
```

Long-running operations return `OperationResult<T>`: `{ kind: "completed", status, value }`, or `{ kind: "accepted", status, location, azureAsyncOperation, retryAfter }` after a `202` that you poll yourself.

## Operations (32)

Every path below starts with `/subscriptions/{subscriptionId}`, except `listOperations`. The first name is the SDK method; the MCP tool is the snake_case form of the same operation.

- `listOperations` - `GET /providers/Microsoft.StorageSync/operations`: list the available Storage Sync operations.
- `listStorageSyncServicesBySubscription` - `GET /providers/Microsoft.StorageSync/storageSyncServices`: list services in a subscription.
- `listStorageSyncServicesByResourceGroup` - `GET /resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`: list services in a resource group.
- `getStorageSyncService` - `GET /resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`: get one service.
- `createStorageSyncService` - `PUT` on the same path: create a service.
- `updateStorageSyncService` - `PATCH` on the same path: patch a service.
- `deleteStorageSyncService` - `DELETE` on the same path: delete a service.
- `listRegisteredServers` - `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers`: list registered servers.
- `getRegisteredServer` - `GET .../registeredServers/{serverId}`: get one registered server.
- `createRegisteredServer` - `PUT .../registeredServers/{serverId}`: add a registered server.
- `deleteRegisteredServer` - `DELETE .../registeredServers/{serverId}`: delete a registered server.
- `listSyncGroups` - `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups`: list sync groups.
- `getSyncGroup` - `GET .../syncGroups/{syncGroupName}`: get one sync group.
- `createSyncGroup` - `PUT .../syncGroups/{syncGroupName}`: create a sync group.
- `deleteSyncGroup` - `DELETE .../syncGroups/{syncGroupName}`: delete a sync group.
- `listCloudEndpoints` - `GET .../syncGroups/{syncGroupName}/cloudEndpoints`: list cloud endpoints.
- `getCloudEndpoint` - `GET .../cloudEndpoints/{cloudEndpointName}`: get one cloud endpoint.
- `createCloudEndpoint` - `PUT .../cloudEndpoints/{cloudEndpointName}`: create a cloud endpoint.
- `deleteCloudEndpoint` - `DELETE .../cloudEndpoints/{cloudEndpointName}`: delete a cloud endpoint.
- `preBackup` - `POST .../cloudEndpoints/{cloudEndpointName}/prebackup`: prepare a backup.
- `postBackup` - `POST .../cloudEndpoints/{cloudEndpointName}/postbackup`: run a backup; returns a `PostBackupResponse`.
- `preRestore` - `POST .../cloudEndpoints/{cloudEndpointName}/prerestore`: prepare a restore.
- `postRestore` - `POST .../cloudEndpoints/{cloudEndpointName}/postrestore`: run a restore.
- `restoreHeartbeat` - `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat`: keep a restore alive.
- `listServerEndpoints` - `GET .../syncGroups/{syncGroupName}/serverEndpoints`: list server endpoints.
- `getServerEndpoint` - `GET .../serverEndpoints/{serverEndpointName}`: get one server endpoint.
- `createServerEndpoint` - `PUT .../serverEndpoints/{serverEndpointName}`: create a server endpoint.
- `updateServerEndpoint` - `PATCH .../serverEndpoints/{serverEndpointName}`: patch a server endpoint.
- `deleteServerEndpoint` - `DELETE .../serverEndpoints/{serverEndpointName}`: delete a server endpoint.
- `recallServerEndpoint` - `POST .../serverEndpoints/{serverEndpointName}/recallAction`: recall a server endpoint.
- `getWorkflow` - `GET .../storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}`: get a workflow.
- `abortWorkflow` - `POST .../workflows/{workflowId}/abort`: abort a workflow.

Paths are shortened here for reading. The exact templates are in `SDK_ENDPOINTS` (in `src/client.ts`) and `MCP_TOOLS` (in `src/mcp.ts`); use those when the exact path matters.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger/`.
