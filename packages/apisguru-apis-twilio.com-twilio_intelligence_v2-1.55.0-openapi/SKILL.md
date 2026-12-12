---
name: apisguru-apis-twilio-com-twilio-intelligence-v2-1-55-0-openapi
description: Call the Twilio - Intelligence API (version 1.55.0, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliointelligencev2-1.55.0-openapi. Use when a task mentions Twilio - Intelligence or operations such as ListService, CreateService, FetchService.
---

# Twilio - Intelligence

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Intelligence API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_intelligence_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_intelligence_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://intelligence.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (13)

- `ListService` — `GET /v2/Services`: Retrieves a list of all Services for an account.
- `CreateService` — `POST /v2/Services`: Create a new Service for the given Account
- `FetchService` — `GET /v2/Services/{Sid}`: Fetch a specific Service.
- `UpdateService` — `POST /v2/Services/{Sid}`: Update a specific Service.
- `DeleteService` — `DELETE /v2/Services/{Sid}`: Delete a specific Service.
- `ListTranscript` — `GET /v2/Transcripts`: Retrieve a list of Transcripts for a given service.
- `CreateTranscript` — `POST /v2/Transcripts`: Create a new Transcript for the service
- `FetchTranscript` — `GET /v2/Transcripts/{Sid}`: Fetch a specific Transcript.
- `DeleteTranscript` — `DELETE /v2/Transcripts/{Sid}`: Delete a specific Transcript.
- `FetchMedia` — `GET /v2/Transcripts/{Sid}/Media`: Get download URLs for media if possible
- `ListOperatorResult` — `GET /v2/Transcripts/{TranscriptSid}/OperatorResults`: Retrieve a list of Operator Results for the given Transcript.
- `FetchOperatorResult` — `GET /v2/Transcripts/{TranscriptSid}/OperatorResults/{OperatorSid}`: Fetch a specific Operator Result for the given Transcript.
- `ListSentence` — `GET /v2/Transcripts/{TranscriptSid}/Sentences`: Get all Transcript Sentences by TranscriptSid

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_intelligence_v2-1.55.0-openapi/`.
