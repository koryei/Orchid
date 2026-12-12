---
name: apisguru-apis-twilio-com-twilio-media-v1-1-55-0-openapi
description: Call the Twilio - Media API (version 1.55.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliomediav1-1.55.0-openapi. Use when a task mentions Twilio - Media or operations such as ListMediaProcessor, CreateMediaProcessor, FetchMediaProcessor.
---

# Twilio - Media

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Media API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_media_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_media_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://media.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (13)

- `ListMediaProcessor` — `GET /v1/MediaProcessors`: Returns a list of MediaProcessors.
- `CreateMediaProcessor` — `POST /v1/MediaProcessors`
- `FetchMediaProcessor` — `GET /v1/MediaProcessors/{Sid}`: Returns a single MediaProcessor resource identified by a SID.
- `UpdateMediaProcessor` — `POST /v1/MediaProcessors/{Sid}`: Updates a MediaProcessor resource identified by a SID.
- `ListMediaRecording` — `GET /v1/MediaRecordings`: Returns a list of MediaRecordings.
- `FetchMediaRecording` — `GET /v1/MediaRecordings/{Sid}`: Returns a single MediaRecording resource identified by a SID.
- `DeleteMediaRecording` — `DELETE /v1/MediaRecordings/{Sid}`: Deletes a MediaRecording resource identified by a SID.
- `ListPlayerStreamer` — `GET /v1/PlayerStreamers`: Returns a list of PlayerStreamers.
- `CreatePlayerStreamer` — `POST /v1/PlayerStreamers`
- `FetchPlayerStreamer` — `GET /v1/PlayerStreamers/{Sid}`: Returns a single PlayerStreamer resource identified by a SID.
- `UpdatePlayerStreamer` — `POST /v1/PlayerStreamers/{Sid}`: Updates a PlayerStreamer resource identified by a SID.
- `FetchPlayerStreamerPlaybackGrant` — `GET /v1/PlayerStreamers/{Sid}/PlaybackGrant`: This method is not enabled.
- `CreatePlayerStreamerPlaybackGrant` — `POST /v1/PlayerStreamers/{Sid}/PlaybackGrant`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_media_v1-1.55.0-openapi/`.
