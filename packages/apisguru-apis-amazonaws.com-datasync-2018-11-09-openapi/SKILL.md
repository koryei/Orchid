---
name: apisguru-apis-amazonaws-com-datasync-2018-11-09-openapi
description: Call the AWS DataSync API (version 2018-11-09, 60 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-datasync-2018-11-09-openapi. Use when a task mentions AWS DataSync or operations such as AddStorageSystem, CancelTaskExecution, CreateAgent.
---

# AWS DataSync

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS DataSync API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-datasync-2018-11-09-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-datasync-2018-11-09-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://datasync.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 60 shown)

- `AddStorageSystem` — `POST /#X-Amz-Target=FmrsService.AddStorageSystem`: Creates an Amazon Web Services resource for an on-premises storage system that you want DataSync…
- `CancelTaskExecution` — `POST /#X-Amz-Target=FmrsService.CancelTaskExecution`: Stops an DataSync task execution that's in progress.
- `CreateAgent` — `POST /#X-Amz-Target=FmrsService.CreateAgent`: Activates an DataSync agent that you've deployed in your storage environment.
- `CreateLocationAzureBlob` — `POST /#X-Amz-Target=FmrsService.CreateLocationAzureBlob`: Creates an endpoint for a Microsoft Azure Blob Storage container that DataSync can use as a…
- `CreateLocationEfs` — `POST /#X-Amz-Target=FmrsService.CreateLocationEfs`: Creates an endpoint for an Amazon EFS file system that DataSync can access for a transfer.
- `CreateLocationFsxLustre` — `POST /#X-Amz-Target=FmrsService.CreateLocationFsxLustre`: Creates an endpoint for an Amazon FSx for Lustre file system.
- `CreateLocationFsxOntap` — `POST /#X-Amz-Target=FmrsService.CreateLocationFsxOntap`: Creates an endpoint for an Amazon FSx for NetApp ONTAP file system that DataSync can access for a…
- `CreateLocationFsxOpenZfs` — `POST /#X-Amz-Target=FmrsService.CreateLocationFsxOpenZfs`: Creates an endpoint for an Amazon FSx for OpenZFS file system that DataSync can access for a…
- `CreateLocationFsxWindows` — `POST /#X-Amz-Target=FmrsService.CreateLocationFsxWindows`: Creates an endpoint for an Amazon FSx for Windows File Server file system.
- `CreateLocationHdfs` — `POST /#X-Amz-Target=FmrsService.CreateLocationHdfs`: Creates an endpoint for a Hadoop Distributed File System (HDFS).
- `CreateLocationNfs` — `POST /#X-Amz-Target=FmrsService.CreateLocationNfs`: Creates an endpoint for a Network File System (NFS) file server that DataSync can use for a data…
- `CreateLocationObjectStorage` — `POST /#X-Amz-Target=FmrsService.CreateLocationObjectStorage`: Creates an endpoint for an object storage system that DataSync can access for a transfer.
- `CreateLocationS3` — `POST /#X-Amz-Target=FmrsService.CreateLocationS3`: A location is an endpoint for an Amazon S3 bucket.
- `CreateLocationSmb` — `POST /#X-Amz-Target=FmrsService.CreateLocationSmb`: Creates an endpoint for a Server Message Block (SMB) file server that DataSync can use for a data…
- `CreateTask` — `POST /#X-Amz-Target=FmrsService.CreateTask`: Configures a task, which defines where and how DataSync transfers your data.
- `DeleteAgent` — `POST /#X-Amz-Target=FmrsService.DeleteAgent`: Deletes an agent.
- `DeleteLocation` — `POST /#X-Amz-Target=FmrsService.DeleteLocation`: Deletes the configuration of a location used by DataSync.
- `DeleteTask` — `POST /#X-Amz-Target=FmrsService.DeleteTask`: Deletes an DataSync task.
- `DescribeAgent` — `POST /#X-Amz-Target=FmrsService.DescribeAgent`: Returns metadata about an DataSync agent, such as its name, endpoint type, and status.
- `DescribeDiscoveryJob` — `POST /#X-Amz-Target=FmrsService.DescribeDiscoveryJob`: Returns information about a DataSync discovery job.
- `DescribeLocationAzureBlob` — `POST /#X-Amz-Target=FmrsService.DescribeLocationAzureBlob`: Provides details about how an DataSync transfer location for Microsoft Azure Blob Storage is…
- `DescribeLocationEfs` — `POST /#X-Amz-Target=FmrsService.DescribeLocationEfs`: Returns metadata about your DataSync location for an Amazon EFS file system.
- `DescribeLocationFsxLustre` — `POST /#X-Amz-Target=FmrsService.DescribeLocationFsxLustre`: Provides details about how an DataSync location for an Amazon FSx for Lustre file system is…
- `DescribeLocationFsxOntap` — `POST /#X-Amz-Target=FmrsService.DescribeLocationFsxOntap`: Provides details about how an DataSync location for an Amazon FSx for NetApp ONTAP file system is…
- `DescribeLocationFsxOpenZfs` — `POST /#X-Amz-Target=FmrsService.DescribeLocationFsxOpenZfs`: Provides details about how an DataSync location for an Amazon FSx for OpenZFS file system is…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-datasync-2018-11-09-openapi/`.
