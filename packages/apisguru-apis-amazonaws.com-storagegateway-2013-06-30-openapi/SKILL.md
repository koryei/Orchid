---
name: apisguru-apis-amazonaws-com-storagegateway-2013-06-30-openapi
description: Call the AWS Storage Gateway API (version 2013-06-30, 90 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-storagegateway-2013-06-30-openapi. Use when a task mentions AWS Storage Gateway or operations such as ActivateGateway, AddCache, AddTagsToResource.
---

# AWS Storage Gateway

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Storage Gateway API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-storagegateway-2013-06-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-storagegateway-2013-06-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://storagegateway.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 90 shown)

- `ActivateGateway` — `POST /#X-Amz-Target=StorageGateway_20130630.ActivateGateway`: Activates the gateway you previously deployed on your host.
- `AddCache` — `POST /#X-Amz-Target=StorageGateway_20130630.AddCache`: Configures one or more gateway local disks as cache for a gateway.
- `AddTagsToResource` — `POST /#X-Amz-Target=StorageGateway_20130630.AddTagsToResource`: Adds one or more tags to the specified resource.
- `AddUploadBuffer` — `POST /#X-Amz-Target=StorageGateway_20130630.AddUploadBuffer`: Configures one or more gateway local disks as upload buffer for a specified gateway.
- `AddWorkingStorage` — `POST /#X-Amz-Target=StorageGateway_20130630.AddWorkingStorage`: Configures one or more gateway local disks as working storage for a gateway.
- `AssignTapePool` — `POST /#X-Amz-Target=StorageGateway_20130630.AssignTapePool`: Assigns a tape to a tape pool for archiving.
- `AssociateFileSystem` — `POST /#X-Amz-Target=StorageGateway_20130630.AssociateFileSystem`: Associate an Amazon FSx file system with the FSx File Gateway.
- `AttachVolume` — `POST /#X-Amz-Target=StorageGateway_20130630.AttachVolume`: Connects a volume to an iSCSI connection and then attaches the volume to the specified gateway.
- `CancelArchival` — `POST /#X-Amz-Target=StorageGateway_20130630.CancelArchival`: Cancels archiving of a virtual tape to the virtual tape shelf (VTS) after the archiving process is…
- `CancelRetrieval` — `POST /#X-Amz-Target=StorageGateway_20130630.CancelRetrieval`: Cancels retrieval of a virtual tape from the virtual tape shelf (VTS) to a gateway after the…
- `CreateCachediSCSIVolume` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateCachediSCSIVolume`: Creates a cached volume on a specified cached volume gateway.
- `CreateNFSFileShare` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateNFSFileShare`: Creates a Network File System (NFS) file share on an existing S3 File Gateway.
- `CreateSMBFileShare` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateSMBFileShare`: Creates a Server Message Block (SMB) file share on an existing S3 File Gateway.
- `CreateSnapshot` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateSnapshot`: Initiates a snapshot of a volume.
- `CreateSnapshotFromVolumeRecoveryPoint` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateSnapshotFromVolumeRecoveryPoint`: Initiates a snapshot of a gateway from a volume recovery point.
- `CreateStorediSCSIVolume` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateStorediSCSIVolume`: Creates a volume on a specified gateway.
- `CreateTapePool` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateTapePool`: Creates a new custom tape pool.
- `CreateTapeWithBarcode` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateTapeWithBarcode`: Creates a virtual tape by using your own barcode.
- `CreateTapes` — `POST /#X-Amz-Target=StorageGateway_20130630.CreateTapes`: Creates one or more virtual tapes.
- `DeleteAutomaticTapeCreationPolicy` — `POST /#X-Amz-Target=StorageGateway_20130630.DeleteAutomaticTapeCreationPolicy`: Deletes the automatic tape creation policy of a gateway.
- `DeleteBandwidthRateLimit` — `POST /#X-Amz-Target=StorageGateway_20130630.DeleteBandwidthRateLimit`: Deletes the bandwidth rate limits of a gateway.
- `DeleteChapCredentials` — `POST /#X-Amz-Target=StorageGateway_20130630.DeleteChapCredentials`: Deletes Challenge-Handshake Authentication Protocol (CHAP) credentials for a specified iSCSI…
- `DeleteFileShare` — `POST /#X-Amz-Target=StorageGateway_20130630.DeleteFileShare`: Deletes a file share from an S3 File Gateway.
- `DeleteGateway` — `POST /#X-Amz-Target=StorageGateway_20130630.DeleteGateway`: Deletes a gateway.
- `DeleteSnapshotSchedule` — `POST /#X-Amz-Target=StorageGateway_20130630.DeleteSnapshotSchedule`: Deletes a snapshot of a volume.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-storagegateway-2013-06-30-openapi/`.
