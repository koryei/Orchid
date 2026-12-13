---
name: apisguru-apis-amazonaws-com-connectparticipant-2018-09-07-6a061
description: Call the Amazon Connect Participant Service API (version 2018-09-07, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-connectparticipant-2018-09-07-openapi. Use when a task mentions Amazon Connect Participant Service or operations such as CompleteAttachmentUpload, CreateParticipantConnection, DisconnectParticipant.
---

# Amazon Connect Participant Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Connect Participant Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-connectparticipant-2018-09-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-connectparticipant-2018-09-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://participant.connect.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (8)

- `CompleteAttachmentUpload` — `POST /participant/complete-attachment-upload#X-Amz-Bearer`: Allows you to confirm that the attachment has been uploaded using the pre-signed URL provided in…
- `CreateParticipantConnection` — `POST /participant/connection#X-Amz-Bearer`: Creates the participant's connection.
- `DisconnectParticipant` — `POST /participant/disconnect#X-Amz-Bearer`: Disconnects a participant.
- `GetAttachment` — `POST /participant/attachment#X-Amz-Bearer`: Provides a pre-signed URL for download of a completed attachment.
- `GetTranscript` — `POST /participant/transcript#X-Amz-Bearer`: Retrieves a transcript of the session, including details about any attachments.
- `SendEvent` — `POST /participant/event#X-Amz-Bearer`: Sends an event.
- `SendMessage` — `POST /participant/message#X-Amz-Bearer`: Sends a message.
- `StartAttachmentUpload` — `POST /participant/start-attachment-upload#X-Amz-Bearer`: Provides a pre-signed Amazon S3 URL in response for uploading the file directly to S3.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-connectparticipant-2018-09-07-openapi/`.
