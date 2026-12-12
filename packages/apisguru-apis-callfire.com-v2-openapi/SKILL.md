---
name: apisguru-apis-callfire-com-v2-openapi
description: Call the CallFire API Documentation API (version V2, 122 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-callfire.com-v2-openapi. Use when a task mentions CallFire API Documentation or operations such as findCalls, sendCalls, findCallBroadcasts.
---

# CallFire API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CallFire API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-callfire.com-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-callfire.com-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.callfire.com/v2`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 122 shown)

- `findCalls` — `GET /calls`: Find calls
- `sendCalls` — `POST /calls`: Send calls
- `findCallBroadcasts` — `GET /calls/broadcasts`: Find call broadcasts
- `createCallBroadcast` — `POST /calls/broadcasts`: Create a call broadcast
- `getCallBroadcast` — `GET /calls/broadcasts/{id}`: Find a specific call broadcast
- `updateCallBroadcast` — `PUT /calls/broadcasts/{id}`: Update a call broadcast
- `archiveVoiceBroadcast` — `POST /calls/broadcasts/{id}/archive`: Archive voice broadcast
- `getCallBroadcastBatches` — `GET /calls/broadcasts/{id}/batches`: Find batches in a call broadcast
- `addCallBroadcastBatch` — `POST /calls/broadcasts/{id}/batches`: Add batches to a call broadcast
- `getCallBroadcastCalls` — `GET /calls/broadcasts/{id}/calls`: Find calls in a call broadcast
- `addCallBroadcastRecipients` — `POST /calls/broadcasts/{id}/recipients`: Add recipients to a call broadcast
- `startVoiceBroadcast` — `POST /calls/broadcasts/{id}/start`: Start voice broadcast
- `getCallBroadcastStats` — `GET /calls/broadcasts/{id}/stats`: Get statistics on call broadcast
- `stopVoiceBroadcast` — `POST /calls/broadcasts/{id}/stop`: Stop voice broadcast
- `toggleCallBroadcastRecipientsStatus` — `POST /calls/broadcasts/{id}/toggleRecipientsStatus`: Disable/enable undialed recipients in broadcast
- `getCallRecording` — `GET /calls/recordings/{id}`: Get call recording by id
- `getCallRecordingMp3` — `GET /calls/recordings/{id}.mp3`: Get call recording in mp3 format
- `getCall` — `GET /calls/{id}`: Find a specific call
- `getCallRecordings` — `GET /calls/{id}/recordings`: Get call recordings for a call
- `getCallRecordingByName` — `GET /calls/{id}/recordings/{name}`: Get call recording by name
- `getCallRecordingMp3ByName` — `GET /calls/{id}/recordings/{name}.mp3`: Get call mp3 recording by name
- `getCampaignBatch` — `GET /campaigns/batches/{id}`: Find a specific batch
- `updateCampaignBatch` — `PUT /campaigns/batches/{id}`: Update a batch
- `findCampaignSounds` — `GET /campaigns/sounds`: Find sounds
- `postCallCampaignSound` — `POST /campaigns/sounds/calls`: Add sound via call

## Verify

Run `bun test` inside `packages/apisguru-apis-callfire.com-v2-openapi/`.
