---
name: apisguru-apis-amazonaws-com-dynamodb-2012-08-10-openapi
description: Call the Amazon DynamoDB API (version 2012-08-10, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-dynamodb-2012-08-10-openapi. Use when a task mentions Amazon DynamoDB or operations such as BatchExecuteStatement, BatchGetItem, BatchWriteItem.
---

# Amazon DynamoDB

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon DynamoDB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-dynamodb-2012-08-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-dynamodb-2012-08-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dynamodb.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 53 shown)

- `BatchExecuteStatement` — `POST /#X-Amz-Target=DynamoDB_20120810.BatchExecuteStatement`: This operation allows you to perform batch reads or writes on data stored in DynamoDB, using…
- `BatchGetItem` — `POST /#X-Amz-Target=DynamoDB_20120810.BatchGetItem`: The BatchGetItem operation returns the attributes of one or more items from one or more tables.
- `BatchWriteItem` — `POST /#X-Amz-Target=DynamoDB_20120810.BatchWriteItem`: The BatchWriteItem operation puts or deletes multiple items in one or more tables.
- `CreateBackup` — `POST /#X-Amz-Target=DynamoDB_20120810.CreateBackup`: Creates a backup for an existing table.
- `CreateGlobalTable` — `POST /#X-Amz-Target=DynamoDB_20120810.CreateGlobalTable`: Creates a global table from an existing table.
- `CreateTable` — `POST /#X-Amz-Target=DynamoDB_20120810.CreateTable`: The CreateTable operation adds a new table to your account.
- `DeleteBackup` — `POST /#X-Amz-Target=DynamoDB_20120810.DeleteBackup`: Deletes an existing backup of a table.
- `DeleteItem` — `POST /#X-Amz-Target=DynamoDB_20120810.DeleteItem`: Deletes a single item in a table by primary key.
- `DeleteTable` — `POST /#X-Amz-Target=DynamoDB_20120810.DeleteTable`: The DeleteTable operation deletes a table and all of its items.
- `DescribeBackup` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeBackup`: Describes an existing backup of a table.
- `DescribeContinuousBackups` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeContinuousBackups`: Checks the status of continuous backups and point in time recovery on the specified table.
- `DescribeContributorInsights` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeContributorInsights`: Returns information about contributor insights for a given table or global secondary index.
- `DescribeEndpoints` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeEndpoints`: Returns the regional endpoint information.
- `DescribeExport` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeExport`: Describes an existing table export.
- `DescribeGlobalTable` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeGlobalTable`: Returns information about the specified global table.
- `DescribeGlobalTableSettings` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeGlobalTableSettings`: Describes Region-specific settings for a global table.
- `DescribeImport` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeImport`: Represents the properties of the import.
- `DescribeKinesisStreamingDestination` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeKinesisStreamingDestination`: Returns information about the status of Kinesis streaming.
- `DescribeLimits` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeLimits`: Returns the current provisioned-capacity quotas for your Amazon Web Services account in a Region…
- `DescribeTable` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeTable`: Returns information about the table, including the current status of the table, when it was…
- `DescribeTableReplicaAutoScaling` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeTableReplicaAutoScaling`: Describes auto scaling settings across replicas of the global table at once.
- `DescribeTimeToLive` — `POST /#X-Amz-Target=DynamoDB_20120810.DescribeTimeToLive`: Gives a description of the Time to Live (TTL) status on the specified table.
- `DisableKinesisStreamingDestination` — `POST /#X-Amz-Target=DynamoDB_20120810.DisableKinesisStreamingDestination`: Stops replication from the DynamoDB table to the Kinesis data stream.
- `EnableKinesisStreamingDestination` — `POST /#X-Amz-Target=DynamoDB_20120810.EnableKinesisStreamingDestination`: Starts table data replication to the specified Kinesis data stream at a timestamp chosen during…
- `ExecuteStatement` — `POST /#X-Amz-Target=DynamoDB_20120810.ExecuteStatement`: This operation allows you to perform reads and singleton writes on data stored in DynamoDB, using…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-dynamodb-2012-08-10-openapi/`.
