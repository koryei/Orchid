---
name: apisguru-apis-amazonaws-com-streams-dynamodb-2012-08-10-openapi
description: Call the Amazon DynamoDB Streams API (version 2012-08-10, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-streams.dynamodb-2012-08-10-openapi. Use when a task mentions Amazon DynamoDB Streams or operations such as DescribeStream, GetRecords, GetShardIterator.
---

# Amazon DynamoDB Streams

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon DynamoDB Streams API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-streams.dynamodb-2012-08-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-streams.dynamodb-2012-08-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://streams.dynamodb.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `DescribeStream` — `POST /#X-Amz-Target=DynamoDBStreams_20120810.DescribeStream`: Returns information about a stream, including the current status of the stream, its Amazon…
- `GetRecords` — `POST /#X-Amz-Target=DynamoDBStreams_20120810.GetRecords`: Retrieves the stream records from a given shard.
- `GetShardIterator` — `POST /#X-Amz-Target=DynamoDBStreams_20120810.GetShardIterator`: Returns a shard iterator.
- `ListStreams` — `POST /#X-Amz-Target=DynamoDBStreams_20120810.ListStreams`: Returns an array of stream ARNs associated with the current account and endpoint.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-streams.dynamodb-2012-08-10-openapi/`.
