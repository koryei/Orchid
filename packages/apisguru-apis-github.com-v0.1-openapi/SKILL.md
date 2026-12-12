---
name: apisguru-apis-github-com-v0-1-openapi
description: Call the Eqivo API API (version v0.1, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-github.com-v0.1-openapi. Use when a task mentions Eqivo API or operations such as POST /v0.1/BulkCall/, POST /v0.1/Call/, POST /v0.1/CancelScheduledHangup/.
---

# Eqivo API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Eqivo API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-github.com-v0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-github.com-v0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://raw.github.com/rtckit/media/master/eqivo/readme-splash.png`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 29 shown)

- `POST /v0.1/BulkCall/`: /v0.1/BulkCall/
- `POST /v0.1/Call/`: /v0.1/Call/
- `POST /v0.1/CancelScheduledHangup/`: /v0.1/CancelScheduledHangup/
- `POST /v0.1/CancelScheduledPlay/`: /v0.1/CancelScheduledPlay/
- `POST /v0.1/ConferenceDeaf/`: /v0.1/ConferenceDeaf/
- `POST /v0.1/ConferenceHangup/`: /v0.1/ConferenceHangup/
- `POST /v0.1/ConferenceKick/`: /v0.1/ConferenceKick/
- `POST /v0.1/ConferenceList/`: /v0.1/ConferenceList/
- `POST /v0.1/ConferenceListMembers/`: /v0.1/ConferenceListMembers/
- `POST /v0.1/ConferenceMute/`: /v0.1/ConferenceMute/
- `POST /v0.1/ConferencePlay/`: /v0.1/ConferencePlay/
- `POST /v0.1/ConferenceRecordStart/`: /v0.1/ConferenceRecordStart/
- `POST /v0.1/ConferenceRecordStop/`: /v0.1/ConferenceRecordStop/
- `POST /v0.1/ConferenceSpeak/`: /v0.1/ConferenceSpeak/
- `POST /v0.1/ConferenceUndeaf/`: /v0.1/ConferenceUndeaf/
- `POST /v0.1/ConferenceUnmute/`: /v0.1/ConferenceUnmute/
- `POST /v0.1/GroupCall/`: /v0.1/GroupCall/
- `POST /v0.1/HangupAllCalls/`: /v0.1/HangupAllCalls/
- `POST /v0.1/HangupCall/`: /v0.1/HangupCall/
- `POST /v0.1/Play/`: /v0.1/Play/
- `POST /v0.1/PlayStop/`: /v0.1/PlayStop/
- `POST /v0.1/RecordStart/`: /v0.1/RecordStart/
- `POST /v0.1/RecordStop/`: /v0.1/RecordStop/
- `POST /v0.1/ScheduleHangup/`: /v0.1/ScheduleHangup/
- `POST /v0.1/SchedulePlay/`: /v0.1/SchedulePlay/

## Verify

Run `bun test` inside `packages/apisguru-apis-github.com-v0.1-openapi/`.
