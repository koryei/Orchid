---
name: apisguru-apis-twilio-com-twilio-insights-v1-1-55-0-openapi
description: Call the Twilio - Insights API (version 1.55.0, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioinsightsv1-1.55.0-openapi. Use when a task mentions Twilio - Insights or operations such as ListConference, FetchConference, ListConferenceParticipant.
---

# Twilio - Insights

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Insights API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_insights_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_insights_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://insights.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (17)

- `ListConference` — `GET /v1/Conferences`: Get a list of Conference Summaries.
- `FetchConference` — `GET /v1/Conferences/{ConferenceSid}`: Get a specific Conference Summary.
- `ListConferenceParticipant` — `GET /v1/Conferences/{ConferenceSid}/Participants`: Get a list of Conference Participants Summaries for a Conference.
- `FetchConferenceParticipant` — `GET /v1/Conferences/{ConferenceSid}/Participants/{ParticipantSid}`: Get a specific Conference Participant Summary for a Conference.
- `ListVideoRoomSummary` — `GET /v1/Video/Rooms`: Get a list of Programmable Video Rooms.
- `FetchVideoRoomSummary` — `GET /v1/Video/Rooms/{RoomSid}`: Get Video Log Analyzer data for a Room.
- `ListVideoParticipantSummary` — `GET /v1/Video/Rooms/{RoomSid}/Participants`: Get a list of room participants.
- `FetchVideoParticipantSummary` — `GET /v1/Video/Rooms/{RoomSid}/Participants/{ParticipantSid}`: Get Video Log Analyzer data for a Room Participant.
- `FetchAccountSettings` — `GET /v1/Voice/Settings`: Get the Voice Insights Settings.
- `UpdateAccountSettings` — `POST /v1/Voice/Settings`: Update a specific Voice Insights Setting.
- `ListCallSummaries` — `GET /v1/Voice/Summaries`: Get a list of Call Summaries.
- `FetchAnnotation` — `GET /v1/Voice/{CallSid}/Annotation`: Get the Annotation for a specific Call.
- `UpdateAnnotation` — `POST /v1/Voice/{CallSid}/Annotation`: Update an Annotation for a specific Call.
- `ListEvent` — `GET /v1/Voice/{CallSid}/Events`: Get a list of Call Insight Events for a Call.
- `ListMetric` — `GET /v1/Voice/{CallSid}/Metrics`: Get a list of Call Metrics for a Call.
- `FetchSummary` — `GET /v1/Voice/{CallSid}/Summary`: Get a specific Call Summary.
- `FetchCall` — `GET /v1/Voice/{Sid}`

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_insights_v1-1.55.0-openapi/`.
