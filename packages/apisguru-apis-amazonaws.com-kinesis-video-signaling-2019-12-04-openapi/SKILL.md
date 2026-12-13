---
name: apisguru-apis-amazonaws-com-kinesis-video-signaling-2019-1-4910a
description: Call the Amazon Kinesis Video Signaling Channels API (version 2019-12-04, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kinesis-video-signaling-2019-12-04-openapi. Use when a task mentions Amazon Kinesis Video Signaling Channels or operations such as GetIceServerConfig, SendAlexaOfferToMaster.
---

# Amazon Kinesis Video Signaling Channels

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis Video Signaling Channels API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kinesis-video-signaling-2019-12-04-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kinesis-video-signaling-2019-12-04-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kinesisvideo.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (2)

- `GetIceServerConfig` — `POST /v1/get-ice-server-config`: Gets the Interactive Connectivity Establishment (ICE) server configuration information, including…
- `SendAlexaOfferToMaster` — `POST /v1/send-alexa-offer-to-master`: This API allows you to connect WebRTC-enabled devices with Alexa display devices.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kinesis-video-signaling-2019-12-04-openapi/`.
