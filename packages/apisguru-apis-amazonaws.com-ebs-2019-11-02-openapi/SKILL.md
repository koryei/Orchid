---
name: apisguru-apis-amazonaws-com-ebs-2019-11-02-openapi
description: Call the Amazon Elastic Block Store API (version 2019-11-02, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ebs-2019-11-02-openapi. Use when a task mentions Amazon Elastic Block Store or operations such as CompleteSnapshot, GetSnapshotBlock, ListChangedBlocks.
---

# Amazon Elastic Block Store

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elastic Block Store API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ebs-2019-11-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ebs-2019-11-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ebs.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `CompleteSnapshot` — `POST /snapshots/completion/{snapshotId}#x-amz-ChangedBlocksCount`: Seals and completes the snapshot after all of the required blocks of data have been written to it.
- `GetSnapshotBlock` — `GET /snapshots/{snapshotId}/blocks/{blockIndex}#blockToken`: Returns the data in a block in an Amazon Elastic Block Store snapshot.
- `ListChangedBlocks` — `GET /snapshots/{secondSnapshotId}/changedblocks`: Returns information about the blocks that are different between two Amazon Elastic Block Store…
- `ListSnapshotBlocks` — `GET /snapshots/{snapshotId}/blocks`: Returns information about the blocks in an Amazon Elastic Block Store snapshot.
- `PutSnapshotBlock` — `PUT /snapshots/{snapshotId}/blocks/{blockIndex}#x-amz-Data-Length&x-amz-Checksum&x-amz-Checksum-Algorithm`: Writes a block of data to a snapshot.
- `StartSnapshot` — `POST /snapshots`: Creates a new Amazon EBS snapshot.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ebs-2019-11-02-openapi/`.
