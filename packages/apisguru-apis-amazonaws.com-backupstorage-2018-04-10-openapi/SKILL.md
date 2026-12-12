---
name: apisguru-apis-amazonaws-com-backupstorage-2018-04-10-openapi
description: Call the AWS Backup Storage API (version 2018-04-10, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-backupstorage-2018-04-10-openapi. Use when a task mentions AWS Backup Storage or operations such as StartObject, DeleteObject, GetChunk.
---

# AWS Backup Storage

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Backup Storage API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-backupstorage-2018-04-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-backupstorage-2018-04-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://backupstorage.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (9)

- `StartObject` — `PUT /backup-jobs/{jobId}/object/{objectName}`: Start upload containing one or many chunks.
- `DeleteObject` — `DELETE /backup-jobs/{jobId}/object/{objectName}`: Delete Object from the incremental base Backup.
- `GetChunk` — `GET /restore-jobs/{jobId}/chunk/{chunkToken}`: Gets the specified object's chunk.
- `GetObjectMetadata` — `GET /restore-jobs/{jobId}/object/{objectToken}/metadata`: Get metadata associated with an Object.
- `ListChunks` — `GET /restore-jobs/{jobId}/chunks/{objectToken}/list`: List chunks in a given Object
- `ListObjects` — `GET /restore-jobs/{jobId}/objects/list`: List all Objects in a given Backup.
- `NotifyObjectComplete` — `PUT /backup-jobs/{jobId}/object/{uploadId}/complete#checksum&checksum-algorithm`: Complete upload
- `PutChunk` — `PUT /backup-jobs/{jobId}/chunk/{uploadId}/{chunkIndex}#length&checksum&checksum-algorithm`: Upload chunk.
- `PutObject` — `PUT /backup-jobs/{jobId}/object/{objectName}/put-object`: Upload object that can store object metadata String and data blob in single API call using inline…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-backupstorage-2018-04-10-openapi/`.
