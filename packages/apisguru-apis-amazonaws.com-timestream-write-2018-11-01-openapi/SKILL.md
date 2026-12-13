---
name: apisguru-apis-amazonaws-com-timestream-write-2018-11-01-openapi
description: Call the Amazon Timestream Write API (version 2018-11-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-timestream-write-2018-11-01-openapi. Use when a task mentions Amazon Timestream Write or operations such as CreateBatchLoadTask, CreateDatabase, CreateTable.
---

# Amazon Timestream Write

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Timestream Write API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-timestream-write-2018-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-timestream-write-2018-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ingest.timestream.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `CreateBatchLoadTask` — `POST /#X-Amz-Target=Timestream_20181101.CreateBatchLoadTask`: Creates a new Timestream batch load task.
- `CreateDatabase` — `POST /#X-Amz-Target=Timestream_20181101.CreateDatabase`: Creates a new Timestream database.
- `CreateTable` — `POST /#X-Amz-Target=Timestream_20181101.CreateTable`: Adds a new table to an existing database in your account.
- `DeleteDatabase` — `POST /#X-Amz-Target=Timestream_20181101.DeleteDatabase`: Deletes a given Timestream database.
- `DeleteTable` — `POST /#X-Amz-Target=Timestream_20181101.DeleteTable`: Deletes a given Timestream table.
- `DescribeBatchLoadTask` — `POST /#X-Amz-Target=Timestream_20181101.DescribeBatchLoadTask`: Returns information about the batch load task, including configurations, mappings, progress, and…
- `DescribeDatabase` — `POST /#X-Amz-Target=Timestream_20181101.DescribeDatabase`: Returns information about the database, including the database name, time that the database was…
- `DescribeEndpoints` — `POST /#X-Amz-Target=Timestream_20181101.DescribeEndpoints`: Returns a list of available endpoints to make Timestream API calls against.
- `DescribeTable` — `POST /#X-Amz-Target=Timestream_20181101.DescribeTable`: Returns information about the table, including the table name, database name, retention duration…
- `ListBatchLoadTasks` — `POST /#X-Amz-Target=Timestream_20181101.ListBatchLoadTasks`: Provides a list of batch load tasks, along with the name, status, when the task is resumable…
- `ListDatabases` — `POST /#X-Amz-Target=Timestream_20181101.ListDatabases`: Returns a list of your Timestream databases.
- `ListTables` — `POST /#X-Amz-Target=Timestream_20181101.ListTables`: Provides a list of tables, along with the name, status, and retention properties of each table.
- `ListTagsForResource` — `POST /#X-Amz-Target=Timestream_20181101.ListTagsForResource`: Lists all tags on a Timestream resource.
- `ResumeBatchLoadTask` — `POST /#X-Amz-Target=Timestream_20181101.ResumeBatchLoadTask`
- `TagResource` — `POST /#X-Amz-Target=Timestream_20181101.TagResource`: Associates a set of tags with a Timestream resource.
- `UntagResource` — `POST /#X-Amz-Target=Timestream_20181101.UntagResource`: Removes the association of tags from a Timestream resource.
- `UpdateDatabase` — `POST /#X-Amz-Target=Timestream_20181101.UpdateDatabase`: Modifies the KMS key for an existing database.
- `UpdateTable` — `POST /#X-Amz-Target=Timestream_20181101.UpdateTable`: Modifies the retention duration of the memory store and magnetic store for your Timestream table.
- `WriteRecords` — `POST /#X-Amz-Target=Timestream_20181101.WriteRecords`: Enables you to write your time-series data into Timestream.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-timestream-write-2018-11-01-openapi/`.
