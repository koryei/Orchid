---
name: apisguru-apis-amazonaws-com-kinesis-video-media-2017-09-30-4c423
description: Call the Amazon Kinesis Video Streams Media API (version 2017-09-30, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kinesis-video-media-2017-09-30-openapi. Use when a task mentions Amazon Kinesis Video Streams Media or operations such as GetMedia.
---

# Amazon Kinesis Video Streams Media

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis Video Streams Media API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kinesis-video-media-2017-09-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kinesis-video-media-2017-09-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kinesisvideo.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `GetMedia` — `POST /getMedia`: Use this API to retrieve media content from a Kinesis video stream.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kinesis-video-media-2017-09-30-openapi/`.
