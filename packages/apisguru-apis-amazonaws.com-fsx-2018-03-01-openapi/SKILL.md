---
name: apisguru-apis-amazonaws-com-fsx-2018-03-01-openapi
description: Call the Amazon FSx API (version 2018-03-01, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-fsx-2018-03-01-openapi. Use when a task mentions Amazon FSx or operations such as AssociateFileSystemAliases, CancelDataRepositoryTask, CopyBackup.
---

# Amazon FSx

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon FSx API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-fsx-2018-03-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-fsx-2018-03-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://fsx.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 41 shown)

- `AssociateFileSystemAliases` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.AssociateFileSystemAliases`: Use this action to associate one or more Domain Name Server (DNS) aliases with an existing Amazon…
- `CancelDataRepositoryTask` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CancelDataRepositoryTask`: Cancels an existing Amazon FSx for Lustre data repository task if that task is in either the…
- `CopyBackup` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CopyBackup`: Copies an existing backup within the same Amazon Web Services account to another Amazon Web…
- `CreateBackup` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateBackup`: Creates a backup of an existing Amazon FSx for Windows File Server file system, Amazon FSx for…
- `CreateDataRepositoryAssociation` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateDataRepositoryAssociation`: Creates an Amazon FSx for Lustre data repository association (DRA).
- `CreateDataRepositoryTask` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateDataRepositoryTask`: Creates an Amazon FSx for Lustre data repository task.
- `CreateFileCache` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateFileCache`: Creates a new Amazon File Cache resource.
- `CreateFileSystem` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateFileSystem`: Creates a new, empty Amazon FSx file system.
- `CreateFileSystemFromBackup` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateFileSystemFromBackup`: Creates a new Amazon FSx for Lustre, Amazon FSx for Windows File Server, or Amazon FSx for OpenZFS…
- `CreateSnapshot` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateSnapshot`: Creates a snapshot of an existing Amazon FSx for OpenZFS volume.
- `CreateStorageVirtualMachine` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateStorageVirtualMachine`: Creates a storage virtual machine (SVM) for an Amazon FSx for ONTAP file system.
- `CreateVolume` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateVolume`: Creates an FSx for ONTAP or Amazon FSx for OpenZFS storage volume.
- `CreateVolumeFromBackup` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateVolumeFromBackup`: Creates a new Amazon FSx for NetApp ONTAP volume from an existing Amazon FSx volume backup.
- `DeleteBackup` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DeleteBackup`: Deletes an Amazon FSx backup.
- `DeleteDataRepositoryAssociation` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DeleteDataRepositoryAssociation`: Deletes a data repository association on an Amazon FSx for Lustre file system.
- `DeleteFileCache` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DeleteFileCache`: Deletes an Amazon File Cache resource.
- `DeleteFileSystem` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DeleteFileSystem`: Deletes a file system.
- `DeleteSnapshot` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DeleteSnapshot`: Deletes an Amazon FSx for OpenZFS snapshot.
- `DeleteStorageVirtualMachine` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DeleteStorageVirtualMachine`: Deletes an existing Amazon FSx for ONTAP storage virtual machine (SVM).
- `DeleteVolume` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DeleteVolume`: Deletes an Amazon FSx for NetApp ONTAP or Amazon FSx for OpenZFS volume.
- `DescribeBackups` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DescribeBackups`: Returns the description of a specific Amazon FSx backup, if a BackupIds value is provided for that…
- `DescribeDataRepositoryAssociations` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DescribeDataRepositoryAssociations`: Returns the description of specific Amazon FSx for Lustre or Amazon File Cache data repository…
- `DescribeDataRepositoryTasks` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DescribeDataRepositoryTasks`: Returns the description of specific Amazon FSx for Lustre or Amazon File Cache data repository…
- `DescribeFileCaches` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DescribeFileCaches`: Returns the description of a specific Amazon File Cache resource, if a FileCacheIds value is…
- `DescribeFileSystemAliases` — `POST /#X-Amz-Target=AWSSimbaAPIService_v20180301.DescribeFileSystemAliases`: Returns the DNS aliases that are associated with the specified Amazon FSx for Windows File Server…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-fsx-2018-03-01-openapi/`.
