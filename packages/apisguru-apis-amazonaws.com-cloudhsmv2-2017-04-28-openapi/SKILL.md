---
name: apisguru-apis-amazonaws-com-cloudhsmv2-2017-04-28-openapi
description: Call the AWS CloudHSM V2 API (version 2017-04-28, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudhsmv2-2017-04-28-openapi. Use when a task mentions AWS CloudHSM V2 or operations such as CopyBackupToRegion, CreateCluster, CreateHsm.
---

# AWS CloudHSM V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CloudHSM V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudhsmv2-2017-04-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudhsmv2-2017-04-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudhsmv2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (15)

- `CopyBackupToRegion` — `POST /#X-Amz-Target=BaldrApiService.CopyBackupToRegion`: Copy an AWS CloudHSM cluster backup to a different region.
- `CreateCluster` — `POST /#X-Amz-Target=BaldrApiService.CreateCluster`: Creates a new AWS CloudHSM cluster.
- `CreateHsm` — `POST /#X-Amz-Target=BaldrApiService.CreateHsm`: Creates a new hardware security module (HSM) in the specified AWS CloudHSM cluster.
- `DeleteBackup` — `POST /#X-Amz-Target=BaldrApiService.DeleteBackup`: Deletes a specified AWS CloudHSM backup.
- `DeleteCluster` — `POST /#X-Amz-Target=BaldrApiService.DeleteCluster`: Deletes the specified AWS CloudHSM cluster.
- `DeleteHsm` — `POST /#X-Amz-Target=BaldrApiService.DeleteHsm`: Deletes the specified HSM.
- `DescribeBackups` — `POST /#X-Amz-Target=BaldrApiService.DescribeBackups`: Gets information about backups of AWS CloudHSM clusters.
- `DescribeClusters` — `POST /#X-Amz-Target=BaldrApiService.DescribeClusters`: Gets information about AWS CloudHSM clusters.
- `InitializeCluster` — `POST /#X-Amz-Target=BaldrApiService.InitializeCluster`: Claims an AWS CloudHSM cluster by submitting the cluster certificate issued by your issuing…
- `ListTags` — `POST /#X-Amz-Target=BaldrApiService.ListTags`: Gets a list of tags for the specified AWS CloudHSM cluster.
- `ModifyBackupAttributes` — `POST /#X-Amz-Target=BaldrApiService.ModifyBackupAttributes`: Modifies attributes for AWS CloudHSM backup.
- `ModifyCluster` — `POST /#X-Amz-Target=BaldrApiService.ModifyCluster`: Modifies AWS CloudHSM cluster.
- `RestoreBackup` — `POST /#X-Amz-Target=BaldrApiService.RestoreBackup`: Restores a specified AWS CloudHSM backup that is in the PENDINGDELETION state.
- `TagResource` — `POST /#X-Amz-Target=BaldrApiService.TagResource`: Adds or overwrites one or more tags for the specified AWS CloudHSM cluster.
- `UntagResource` — `POST /#X-Amz-Target=BaldrApiService.UntagResource`: Removes the specified tag or tags from the specified AWS CloudHSM cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudhsmv2-2017-04-28-openapi/`.
