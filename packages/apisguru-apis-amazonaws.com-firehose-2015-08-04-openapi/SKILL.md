---
name: apisguru-apis-amazonaws-com-firehose-2015-08-04-openapi
description: Call the Amazon Kinesis Firehose API (version 2015-08-04, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-firehose-2015-08-04-openapi. Use when a task mentions Amazon Kinesis Firehose or operations such as CreateDeliveryStream, DeleteDeliveryStream, DescribeDeliveryStream.
---

# Amazon Kinesis Firehose

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis Firehose API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-firehose-2015-08-04-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-firehose-2015-08-04-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://firehose.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (12)

- `CreateDeliveryStream` — `POST /#X-Amz-Target=Firehose_20150804.CreateDeliveryStream`: Creates a Kinesis Data Firehose delivery stream.
- `DeleteDeliveryStream` — `POST /#X-Amz-Target=Firehose_20150804.DeleteDeliveryStream`: Deletes a delivery stream and its data.
- `DescribeDeliveryStream` — `POST /#X-Amz-Target=Firehose_20150804.DescribeDeliveryStream`: Describes the specified delivery stream and its status.
- `ListDeliveryStreams` — `POST /#X-Amz-Target=Firehose_20150804.ListDeliveryStreams`: Lists your delivery streams in alphabetical order of their names.
- `ListTagsForDeliveryStream` — `POST /#X-Amz-Target=Firehose_20150804.ListTagsForDeliveryStream`: Lists the tags for the specified delivery stream.
- `PutRecord` — `POST /#X-Amz-Target=Firehose_20150804.PutRecord`: Writes a single data record into an Amazon Kinesis Data Firehose delivery stream.
- `PutRecordBatch` — `POST /#X-Amz-Target=Firehose_20150804.PutRecordBatch`: Writes multiple data records into a delivery stream in a single call, which can achieve higher…
- `StartDeliveryStreamEncryption` — `POST /#X-Amz-Target=Firehose_20150804.StartDeliveryStreamEncryption`: Enables server-side encryption (SSE) for the delivery stream.
- `StopDeliveryStreamEncryption` — `POST /#X-Amz-Target=Firehose_20150804.StopDeliveryStreamEncryption`: Disables server-side encryption (SSE) for the delivery stream.
- `TagDeliveryStream` — `POST /#X-Amz-Target=Firehose_20150804.TagDeliveryStream`: Adds or updates tags for the specified delivery stream.
- `UntagDeliveryStream` — `POST /#X-Amz-Target=Firehose_20150804.UntagDeliveryStream`: Removes tags from the specified delivery stream.
- `UpdateDestination` — `POST /#X-Amz-Target=Firehose_20150804.UpdateDestination`: Updates the specified destination of the specified delivery stream.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-firehose-2015-08-04-openapi/`.
