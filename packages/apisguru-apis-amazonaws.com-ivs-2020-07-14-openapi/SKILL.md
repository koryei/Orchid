---
name: apisguru-apis-amazonaws-com-ivs-2020-07-14-openapi
description: Call the Amazon Interactive Video Service API (version 2020-07-14, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ivs-2020-07-14-openapi. Use when a task mentions Amazon Interactive Video Service or operations such as BatchGetChannel, BatchGetStreamKey, BatchStartViewerSessionRevocation.
---

# Amazon Interactive Video Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Interactive Video Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ivs-2020-07-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ivs-2020-07-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ivs.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 30 shown)

- `BatchGetChannel` — `POST /BatchGetChannel`: Performs GetChannel on multiple ARNs simultaneously.
- `BatchGetStreamKey` — `POST /BatchGetStreamKey`: Performs GetStreamKey on multiple ARNs simultaneously.
- `BatchStartViewerSessionRevocation` — `POST /BatchStartViewerSessionRevocation`: Performs StartViewerSessionRevocation on multiple channel ARN and viewer ID pairs simultaneously.
- `CreateChannel` — `POST /CreateChannel`: Creates a new channel and an associated stream key to start streaming.
- `CreateRecordingConfiguration` — `POST /CreateRecordingConfiguration`: Creates a new recording configuration, used to enable recording to Amazon S3.
- `CreateStreamKey` — `POST /CreateStreamKey`: Creates a stream key, used to initiate a stream, for the specified channel ARN.
- `DeleteChannel` — `POST /DeleteChannel`: Deletes the specified channel and its associated stream keys.
- `DeletePlaybackKeyPair` — `POST /DeletePlaybackKeyPair`: Deletes a specified authorization key pair.
- `DeleteRecordingConfiguration` — `POST /DeleteRecordingConfiguration`: Deletes the recording configuration for the specified ARN.
- `DeleteStreamKey` — `POST /DeleteStreamKey`: Deletes the stream key for the specified ARN, so it can no longer be used to stream.
- `GetChannel` — `POST /GetChannel`: Gets the channel configuration for the specified channel ARN.
- `GetPlaybackKeyPair` — `POST /GetPlaybackKeyPair`: Gets a specified playback authorization key pair and returns the arn and fingerprint .
- `GetRecordingConfiguration` — `POST /GetRecordingConfiguration`: Gets the recording configuration for the specified ARN.
- `GetStream` — `POST /GetStream`: Gets information about the active (live) stream on a specified channel.
- `GetStreamKey` — `POST /GetStreamKey`: Gets stream-key information for a specified ARN.
- `GetStreamSession` — `POST /GetStreamSession`: Gets metadata on a specified stream.
- `ImportPlaybackKeyPair` — `POST /ImportPlaybackKeyPair`: Imports the public portion of a new key pair and returns its arn and fingerprint .
- `ListChannels` — `POST /ListChannels`: Gets summary information about all channels in your account, in the Amazon Web Services region…
- `ListPlaybackKeyPairs` — `POST /ListPlaybackKeyPairs`: Gets summary information about playback key pairs.
- `ListRecordingConfigurations` — `POST /ListRecordingConfigurations`: Gets summary information about all recording configurations in your account, in the Amazon Web…
- `ListStreamKeys` — `POST /ListStreamKeys`: Gets summary information about stream keys for the specified channel.
- `ListStreamSessions` — `POST /ListStreamSessions`: Gets a summary of current and previous streams for a specified channel in your account, in the AWS…
- `ListStreams` — `POST /ListStreams`: Gets summary information about live streams in your account, in the Amazon Web Services region…
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Gets information about Amazon Web Services tags for the specified ARN.
- `TagResource` — `POST /tags/{resourceArn}`: Adds or updates tags for the Amazon Web Services resource with the specified ARN.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ivs-2020-07-14-openapi/`.
