---
name: apisguru-apis-amazonaws-com-dynamodb-2011-12-05-openapi
description: Call the Amazon DynamoDB API (version 2011-12-05, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-dynamodb-2011-12-05-openapi. Use when a task mentions Amazon DynamoDB or operations such as BatchGetItem, BatchWriteItem, CreateTable.
---

# Amazon DynamoDB

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon DynamoDB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-dynamodb-2011-12-05-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-dynamodb-2011-12-05-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dynamodb.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `BatchGetItem` — `POST /#X-Amz-Target=DynamoDB_20111205.BatchGetItem`: Retrieves the attributes for multiple items from multiple tables using their primary keys.
- `BatchWriteItem` — `POST /#X-Amz-Target=DynamoDB_20111205.BatchWriteItem`: Allows to execute a batch of Put and/or Delete Requests for many tables in a single call.
- `CreateTable` — `POST /#X-Amz-Target=DynamoDB_20111205.CreateTable`: Adds a new table to your account.
- `DeleteItem` — `POST /#X-Amz-Target=DynamoDB_20111205.DeleteItem`: Deletes a single item in a table by primary key.
- `DeleteTable` — `POST /#X-Amz-Target=DynamoDB_20111205.DeleteTable`: Deletes a table and all of its items.
- `DescribeTable` — `POST /#X-Amz-Target=DynamoDB_20111205.DescribeTable`: Retrieves information about the table, including the current status of the table, the primary key…
- `GetItem` — `POST /#X-Amz-Target=DynamoDB_20111205.GetItem`: Retrieves a set of Attributes for an item that matches the primary key.
- `ListTables` — `POST /#X-Amz-Target=DynamoDB_20111205.ListTables`: Retrieves a paginated list of table names created by the AWS Account of the caller in the AWS…
- `PutItem` — `POST /#X-Amz-Target=DynamoDB_20111205.PutItem`: Creates a new item, or replaces an old item with a new item (including all the attributes).
- `Query` — `POST /#X-Amz-Target=DynamoDB_20111205.Query`: Gets the values of one or more items and its attributes by primary key (composite primary key…
- `Scan` — `POST /#X-Amz-Target=DynamoDB_20111205.Scan`: Retrieves one or more items and its attributes by performing a full scan of a table.
- `UpdateItem` — `POST /#X-Amz-Target=DynamoDB_20111205.UpdateItem`: Edits an existing item's attributes.
- `UpdateTable` — `POST /#X-Amz-Target=DynamoDB_20111205.UpdateTable`: Updates the provisioned throughput for the given table.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-dynamodb-2011-12-05-openapi/`.
