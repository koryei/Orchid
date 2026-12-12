---
name: apisguru-apis-nexmo-com-voice-1-3-10-openapi
description: Call the Voice API API (version 1.3.10, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nexmo.com-voice-1.3.10-openapi. Use when a task mentions Voice API or operations such as getCalls, createCall, getCall.
---

# Voice API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Voice API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nexmo.com-voice-1.3.10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nexmo.com-voice-1.3.10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.nexmo.com/v1/calls`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (9)

- `getCalls` — `GET /`: Get details of your calls
- `createCall` — `POST /`: Create an outbound call
- `getCall` — `GET /{uuid}`: Get detail of a specific call
- `updateCall` — `PUT /{uuid}`: Modify an in progress call
- `startDTMF` — `PUT /{uuid}/dtmf`: Play DTMF tones into a call
- `startStream` — `PUT /{uuid}/stream`: Play an audio file into a call
- `stopStream` — `DELETE /{uuid}/stream`: Stop playing an audio file into a call
- `startTalk` — `PUT /{uuid}/talk`: Play text to speech into a call
- `stopTalk` — `DELETE /{uuid}/talk`: Stop text to speech in a call

## Verify

Run `bun test` inside `packages/apisguru-apis-nexmo.com-voice-1.3.10-openapi/`.
