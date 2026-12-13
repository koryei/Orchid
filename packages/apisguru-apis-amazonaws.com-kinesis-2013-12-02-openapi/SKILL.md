---
name: apisguru-apis-amazonaws-com-kinesis-2013-12-02-openapi
description: Call the Amazon Kinesis API (version 2013-12-02, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kinesis-2013-12-02-openapi. Use when a task mentions Amazon Kinesis or operations such as AddTagsToStream, CreateStream, DecreaseStreamRetentionPeriod.
---

# Amazon Kinesis

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kinesis-2013-12-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kinesis-2013-12-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kinesis.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 28 shown)

- `AddTagsToStream` — `POST /#X-Amz-Target=Kinesis_20131202.AddTagsToStream`: Adds or updates tags for the specified Kinesis data stream.
- `CreateStream` — `POST /#X-Amz-Target=Kinesis_20131202.CreateStream`: Creates a Kinesis data stream.
- `DecreaseStreamRetentionPeriod` — `POST /#X-Amz-Target=Kinesis_20131202.DecreaseStreamRetentionPeriod`: Decreases the Kinesis data stream's retention period, which is the length of time data records are…
- `DeleteStream` — `POST /#X-Amz-Target=Kinesis_20131202.DeleteStream`: Deletes a Kinesis data stream and all its shards and data.
- `DeregisterStreamConsumer` — `POST /#X-Amz-Target=Kinesis_20131202.DeregisterStreamConsumer`: To deregister a consumer, provide its ARN.
- `DescribeLimits` — `POST /#X-Amz-Target=Kinesis_20131202.DescribeLimits`: Describes the shard limits and usage for the account.
- `DescribeStream` — `POST /#X-Amz-Target=Kinesis_20131202.DescribeStream`: Describes the specified Kinesis data stream.
- `DescribeStreamConsumer` — `POST /#X-Amz-Target=Kinesis_20131202.DescribeStreamConsumer`: To get the description of a registered consumer, provide the ARN of the consumer.
- `DescribeStreamSummary` — `POST /#X-Amz-Target=Kinesis_20131202.DescribeStreamSummary`: Provides a summarized description of the specified Kinesis data stream without the shard list.
- `DisableEnhancedMonitoring` — `POST /#X-Amz-Target=Kinesis_20131202.DisableEnhancedMonitoring`: Disables enhanced monitoring.
- `EnableEnhancedMonitoring` — `POST /#X-Amz-Target=Kinesis_20131202.EnableEnhancedMonitoring`: Enables enhanced Kinesis data stream monitoring for shard-level metrics.
- `GetRecords` — `POST /#X-Amz-Target=Kinesis_20131202.GetRecords`: Gets data records from a Kinesis data stream's shard.
- `GetShardIterator` — `POST /#X-Amz-Target=Kinesis_20131202.GetShardIterator`: Gets an Amazon Kinesis shard iterator.
- `IncreaseStreamRetentionPeriod` — `POST /#X-Amz-Target=Kinesis_20131202.IncreaseStreamRetentionPeriod`: Increases the Kinesis data stream's retention period, which is the length of time data records are…
- `ListShards` — `POST /#X-Amz-Target=Kinesis_20131202.ListShards`: Lists the shards in a stream and provides information about each shard.
- `ListStreamConsumers` — `POST /#X-Amz-Target=Kinesis_20131202.ListStreamConsumers`: Lists the consumers registered to receive data from a stream using enhanced fan-out, and provides…
- `ListStreams` — `POST /#X-Amz-Target=Kinesis_20131202.ListStreams`: Lists your Kinesis data streams.
- `ListTagsForStream` — `POST /#X-Amz-Target=Kinesis_20131202.ListTagsForStream`: Lists the tags for the specified Kinesis data stream.
- `MergeShards` — `POST /#X-Amz-Target=Kinesis_20131202.MergeShards`: Merges two adjacent shards in a Kinesis data stream and combines them into a single shard to…
- `PutRecord` — `POST /#X-Amz-Target=Kinesis_20131202.PutRecord`: Writes a single data record into an Amazon Kinesis data stream.
- `PutRecords` — `POST /#X-Amz-Target=Kinesis_20131202.PutRecords`: Writes multiple data records into a Kinesis data stream in a single call (also referred to as a…
- `RegisterStreamConsumer` — `POST /#X-Amz-Target=Kinesis_20131202.RegisterStreamConsumer`: Registers a consumer with a Kinesis data stream.
- `RemoveTagsFromStream` — `POST /#X-Amz-Target=Kinesis_20131202.RemoveTagsFromStream`: Removes tags from the specified Kinesis data stream.
- `SplitShard` — `POST /#X-Amz-Target=Kinesis_20131202.SplitShard`: Splits a shard into two new shards in the Kinesis data stream, to increase the stream's capacity…
- `StartStreamEncryption` — `POST /#X-Amz-Target=Kinesis_20131202.StartStreamEncryption`: Enables or updates server-side encryption using an Amazon Web Services KMS key for a specified…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kinesis-2013-12-02-openapi/`.
