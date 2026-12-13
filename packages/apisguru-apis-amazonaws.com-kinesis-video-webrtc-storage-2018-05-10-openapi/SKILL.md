---
name: apisguru-apis-amazonaws-com-kinesis-video-webrtc-storage-2-b3985
description: Call the Amazon Kinesis Video WebRTC Storage API (version 2018-05-10, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kinesis-video-webrtc-storage-2018-05-10-openapi. Use when a task mentions Amazon Kinesis Video WebRTC Storage or operations such as JoinStorageSession.
---

# Amazon Kinesis Video WebRTC Storage

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis Video WebRTC Storage API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kinesis-video-webrtc-storage-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kinesis-video-webrtc-storage-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kinesisvideo.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (1)

- `JoinStorageSession` — `POST /joinStorageSession`: Join the ongoing one way-video and/or multi-way audio WebRTC session as a video producing device…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kinesis-video-webrtc-storage-2018-05-10-openapi/`.
