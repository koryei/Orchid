---
name: apisguru-apis-azure-com-netapp-2019-10-01-swagger
description: Call the Microsoft NetApp API (version 2019-10-01, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-netapp-2019-10-01-swagger. Use when a task mentions Microsoft NetApp, Azure NetApp Files, capacity pools, volumes, snapshots, mount targets or volume replication, or operations such as Accounts_List, Volumes_CreateOrUpdate or Snapshots_Create.
---

# Microsoft NetApp

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Microsoft NetApp API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when a request sounds like one of these:

- "List the NetApp accounts in resource group myRG" ( `Accounts_List` )
- "Create or update a NetApp account" or "delete this account" ( `Accounts_CreateOrUpdate`, `Accounts_Delete` )
- "Show the capacity pools of account1" or "resize pool1" ( `Pools_List`, `Pools_Update` )
- "Create a volume in pool1" or "list the volumes of a pool" ( `Volumes_CreateOrUpdate`, `Volumes_List` )
- "Is this volume name available in eastus?" or "is this file path free?" ( `NetAppResource_CheckNameAvailability`, `NetAppResource_CheckFilePathAvailability` )
- "Set up replication from this volume to a remote volume", "break replication", "resync replication" ( `Volumes_AuthorizeReplication`, `Volumes_BreakReplication`, `Volumes_ResyncReplication` )
- "What is the replication status of volume1?" ( `Volumes_ReplicationStatus` )
- "Which mount targets does this volume have?" ( `MountTargets_List` )
- "Take a snapshot of volume1", "list snapshots", "delete snapshot1" ( `Snapshots_Create`, `Snapshots_List`, `Snapshots_Delete` )
- "What operations does the NetApp resource provider offer?" ( `Operations_List` )

Do not use it for other Azure services, and do not use it if you have no Azure subscription, resource group or access token.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-netapp-2019-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and `OrchidClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-netapp-2019-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER` is a ready-made server.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 bearer token. Pass it as `accessToken` (a string, or a function that returns one) on the client. The spec names the scheme `azure_auth` with the `user_impersonation` scope.
5. Path parameters: pass `subscriptionId` once on the client, or per call. `resourceGroupName`, `accountName`, `poolName`, `volumeName` and `snapshotName` are required by the operations that use them.

```ts
import { OrchidClient } from "@orchid/apisguru-apis-azure.com-netapp-2019-10-01-swagger";

const client = new OrchidClient({ accessToken: token, subscriptionId });
const snapshots = await client.listSnapshots({
  resourceGroupName: "myRG",
  accountName: "account1",
  poolName: "pool1",
  volumeName: "volume1",
});
```

## Operations (29)

Every operation is available in both the SDK and the MCP server.

- `Operations_List` — `GET /providers/Microsoft.NetApp/operations`: Describes the Resource Provider
- `NetAppResource_CheckFilePathAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability`: Check file path availability
- `NetAppResource_CheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability`: Check resource name availability
- `Accounts_List` / `Accounts_Get` / `Accounts_CreateOrUpdate` / `Accounts_Update` / `Accounts_Delete` — `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts[/{accountName}]`: list, read, create, update and delete NetApp accounts
- `Pools_List` / `Pools_Get` / `Pools_CreateOrUpdate` / `Pools_Update` / `Pools_Delete` — `.../netAppAccounts/{accountName}/capacityPools[/{poolName}]`: list, read, create, update and delete capacity pools
- `Volumes_List` / `Volumes_Get` / `Volumes_CreateOrUpdate` / `Volumes_Update` / `Volumes_Delete` — `.../capacityPools/{poolName}/volumes[/{volumeName}]`: list, read, create, update and delete volumes
- `Volumes_AuthorizeReplication` / `Volumes_BreakReplication` / `Volumes_DeleteReplication` / `Volumes_ResyncReplication` / `Volumes_ReplicationStatus` — `.../volumes/{volumeName}/authorizeReplication`, `/breakReplication`, `/deleteReplication`, `/resyncReplication`, `/replicationStatus`: manage and read volume replication
- `MountTargets_List` — `.../volumes/{volumeName}/mountTargets`: Describe all mount targets
- `Snapshots_List` / `Snapshots_Get` / `Snapshots_Create` / `Snapshots_Update` / `Snapshots_Delete` — `.../volumes/{volumeName}/snapshots[/{snapshotName}]`: list, read, create, update and delete snapshots

## Errors

A failed SDK call rejects with `ApiError`, which carries `status` and `body`. Retries happen on 429, 502, 503 and 504. An MCP tool never throws: it returns `{ isError: true, content: [{ type: "text", text }] }`, and the text starts with the HTTP status when the API answered with an error.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-netapp-2019-10-01-swagger/`.
