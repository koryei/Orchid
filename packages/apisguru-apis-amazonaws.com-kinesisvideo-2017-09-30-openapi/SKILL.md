---
name: apisguru-apis-amazonaws-com-kinesisvideo-2017-09-30-openapi
description: Call the Amazon Kinesis Video Streams API (version 2017-09-30, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kinesisvideo-2017-09-30-openapi. Use when a task mentions Amazon Kinesis Video Streams or operations such as CreateSignalingChannel, CreateStream, DeleteEdgeConfiguration.
---

# Amazon Kinesis Video Streams

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis Video Streams API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kinesisvideo-2017-09-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kinesisvideo-2017-09-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kinesisvideo.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 30 shown)

- `CreateSignalingChannel` — `POST /createSignalingChannel`: Creates a signaling channel.
- `CreateStream` — `POST /createStream`: Creates a new Kinesis video stream.
- `DeleteEdgeConfiguration` — `POST /deleteEdgeConfiguration`: An asynchronous API that deletes a stream’s existing edge configuration, as well as the…
- `DeleteSignalingChannel` — `POST /deleteSignalingChannel`: Deletes a specified signaling channel.
- `DeleteStream` — `POST /deleteStream`: Deletes a Kinesis video stream and the data contained in the stream.
- `DescribeEdgeConfiguration` — `POST /describeEdgeConfiguration`: Describes a stream’s edge configuration that was set using the StartEdgeConfigurationUpdate API…
- `DescribeImageGenerationConfiguration` — `POST /describeImageGenerationConfiguration`: Gets the ImageGenerationConfiguration for a given Kinesis video stream.
- `DescribeMappedResourceConfiguration` — `POST /describeMappedResourceConfiguration`: Returns the most current information about the stream.
- `DescribeMediaStorageConfiguration` — `POST /describeMediaStorageConfiguration`: Returns the most current information about the channel.
- `DescribeNotificationConfiguration` — `POST /describeNotificationConfiguration`: Gets the NotificationConfiguration for a given Kinesis video stream.
- `DescribeSignalingChannel` — `POST /describeSignalingChannel`: Returns the most current information about the signaling channel.
- `DescribeStream` — `POST /describeStream`: Returns the most current information about the specified stream.
- `GetDataEndpoint` — `POST /getDataEndpoint`: Gets an endpoint for a specified stream for either reading or writing.
- `GetSignalingChannelEndpoint` — `POST /getSignalingChannelEndpoint`: Provides an endpoint for the specified signaling channel to send and receive messages.
- `ListEdgeAgentConfigurations` — `POST /listEdgeAgentConfigurations`: Returns an array of edge configurations associated with the specified Edge Agent.
- `ListSignalingChannels` — `POST /listSignalingChannels`: Returns an array of ChannelInfo objects.
- `ListStreams` — `POST /listStreams`: Returns an array of StreamInfo objects.
- `ListTagsForResource` — `POST /ListTagsForResource`: Returns a list of tags associated with the specified signaling channel.
- `ListTagsForStream` — `POST /listTagsForStream`: Returns a list of tags associated with the specified stream.
- `StartEdgeConfigurationUpdate` — `POST /startEdgeConfigurationUpdate`: An asynchronous API that updates a stream’s existing edge configuration.
- `TagResource` — `POST /TagResource`: Adds one or more tags to a signaling channel.
- `TagStream` — `POST /tagStream`: Adds one or more tags to a stream.
- `UntagResource` — `POST /UntagResource`: Removes one or more tags from a signaling channel.
- `UntagStream` — `POST /untagStream`: Removes one or more tags from a stream.
- `UpdateDataRetention` — `POST /updateDataRetention`: Increases or decreases the stream's data retention period by the value that you specify.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kinesisvideo-2017-09-30-openapi/`.
