---
name: apisguru-apis-amazonaws-com-elasticfilesystem-2015-02-01-openapi
description: Call the Amazon Elastic File System API (version 2015-02-01, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elasticfilesystem-2015-02-01-openapi. Use when a task mentions Amazon Elastic File System or operations such as DescribeAccessPoints, CreateAccessPoint, DescribeFileSystems.
---

# Amazon Elastic File System

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elastic File System API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elasticfilesystem-2015-02-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elasticfilesystem-2015-02-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://elasticfilesystem.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 30 shown)

- `DescribeAccessPoints` — `GET /2015-02-01/access-points`: Returns the description of a specific Amazon EFS access point if the AccessPointId is provided.
- `CreateAccessPoint` — `POST /2015-02-01/access-points`: Creates an EFS access point.
- `DescribeFileSystems` — `GET /2015-02-01/file-systems`: Returns the description of a specific Amazon EFS file system if either the file system…
- `CreateFileSystem` — `POST /2015-02-01/file-systems`: Creates a new, empty file system.
- `DescribeMountTargets` — `GET /2015-02-01/mount-targets`: Returns the descriptions of all the current mount targets, or a specific mount target, for a file…
- `CreateMountTarget` — `POST /2015-02-01/mount-targets`: Creates a mount target for a file system.
- `CreateReplicationConfiguration` — `POST /2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration`: Creates a replication configuration that replicates an existing EFS file system to a new…
- `DeleteReplicationConfiguration` — `DELETE /2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration`: Deletes an existing replication configuration.
- `CreateTags` — `POST /2015-02-01/create-tags/{FileSystemId}`: DEPRECATED - CreateTags is deprecated and not maintained.
- `DeleteAccessPoint` — `DELETE /2015-02-01/access-points/{AccessPointId}`: Deletes the specified access point.
- `UpdateFileSystem` — `PUT /2015-02-01/file-systems/{FileSystemId}`: Updates the throughput mode or the amount of provisioned throughput of an existing file system.
- `DeleteFileSystem` — `DELETE /2015-02-01/file-systems/{FileSystemId}`: Deletes a file system, permanently severing access to its contents.
- `DescribeFileSystemPolicy` — `GET /2015-02-01/file-systems/{FileSystemId}/policy`: Returns the FileSystemPolicy for the specified EFS file system.
- `PutFileSystemPolicy` — `PUT /2015-02-01/file-systems/{FileSystemId}/policy`: Applies an Amazon EFS FileSystemPolicy to an Amazon EFS file system.
- `DeleteFileSystemPolicy` — `DELETE /2015-02-01/file-systems/{FileSystemId}/policy`: Deletes the FileSystemPolicy for the specified file system.
- `DeleteMountTarget` — `DELETE /2015-02-01/mount-targets/{MountTargetId}`: Deletes the specified mount target.
- `DeleteTags` — `POST /2015-02-01/delete-tags/{FileSystemId}`: DEPRECATED - DeleteTags is deprecated and not maintained.
- `DescribeAccountPreferences` — `GET /2015-02-01/account-preferences`: Returns the account preferences settings for the Amazon Web Services account associated with the…
- `PutAccountPreferences` — `PUT /2015-02-01/account-preferences`: Use this operation to set the account preference in the current Amazon Web Services Region to use…
- `DescribeBackupPolicy` — `GET /2015-02-01/file-systems/{FileSystemId}/backup-policy`: Returns the backup policy for the specified EFS file system.
- `PutBackupPolicy` — `PUT /2015-02-01/file-systems/{FileSystemId}/backup-policy`: Updates the file system's backup policy.
- `DescribeLifecycleConfiguration` — `GET /2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration`: Returns the current LifecycleConfiguration object for the specified Amazon EFS file system.
- `PutLifecycleConfiguration` — `PUT /2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration`: Use this action to manage EFS lifecycle management and EFS Intelligent-Tiering.
- `DescribeMountTargetSecurityGroups` — `GET /2015-02-01/mount-targets/{MountTargetId}/security-groups`: Returns the security groups currently in effect for a mount target.
- `ModifyMountTargetSecurityGroups` — `PUT /2015-02-01/mount-targets/{MountTargetId}/security-groups`: Modifies the set of security groups in effect for a mount target.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elasticfilesystem-2015-02-01-openapi/`.
