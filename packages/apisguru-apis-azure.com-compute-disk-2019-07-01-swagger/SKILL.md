---
name: apisguru-apis-azure-com-compute-disk-2019-07-01-swagger
description: Call the DiskResourceProviderClient API (version 2019-07-01, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-compute-disk-2019-07-01-swagger. Use when a task mentions DiskResourceProviderClient or operations such as DiskEncryptionSetsList, DisksList, SnapshotsList.
---

# DiskResourceProviderClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DiskResourceProviderClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-compute-disk-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-compute-disk-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (22)

- `DiskEncryptionSetsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/diskEncryptionSets`: Lists all the disk encryption sets under a subscription.
- `DisksList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks`: Lists all the disks under a subscription.
- `SnapshotsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots`: Lists snapshots under a subscription.
- `DiskEncryptionSetsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets`: Lists all the disk encryption sets under a resource group.
- `DiskEncryptionSetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}`: Gets information about a disk encryption set.
- `DiskEncryptionSetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}`: Creates or updates a disk encryption set
- `DiskEncryptionSetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}`: Deletes a disk encryption set.
- `DiskEncryptionSetsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/diskEncryptionSets/{diskEncryptionSetName}`: Updates (patches) a disk encryption set.
- `DisksListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks`: Lists all the disks under a resource group.
- `DisksGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`: Gets information about a disk.
- `DisksCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`: Creates or updates a disk.
- `DisksDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`: Deletes a disk.
- `DisksUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`: Updates (patches) a disk.
- `DisksGrantAccess` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess`: Grants access to a disk.
- `DisksRevokeAccess` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess`: Revokes access to a disk.
- `SnapshotsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots`: Lists snapshots under a resource group.
- `SnapshotsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`: Gets information about a snapshot.
- `SnapshotsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`: Creates or updates a snapshot.
- `SnapshotsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`: Deletes a snapshot.
- `SnapshotsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`: Updates (patches) a snapshot.
- `SnapshotsGrantAccess` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess`: Grants access to a snapshot.
- `SnapshotsRevokeAccess` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess`: Revokes access to a snapshot.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-disk-2019-07-01-swagger/`.
