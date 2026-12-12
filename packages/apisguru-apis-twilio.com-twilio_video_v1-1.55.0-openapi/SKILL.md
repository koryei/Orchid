---
name: apisguru-apis-twilio-com-twilio-video-v1-1-55-0-openapi
description: Call the Twilio - Video API (version 1.55.0, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliovideov1-1.55.0-openapi. Use when a task mentions Twilio - Video or operations such as ListCompositionHook, CreateCompositionHook, FetchCompositionHook.
---

# Twilio - Video

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Video API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_video_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_video_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://video.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 35 shown)

- `ListCompositionHook` — `GET /v1/CompositionHooks`: List of all Recording CompositionHook resources.
- `CreateCompositionHook` — `POST /v1/CompositionHooks`
- `FetchCompositionHook` — `GET /v1/CompositionHooks/{Sid}`: Returns a single CompositionHook resource identified by a CompositionHook SID.
- `UpdateCompositionHook` — `POST /v1/CompositionHooks/{Sid}`
- `DeleteCompositionHook` — `DELETE /v1/CompositionHooks/{Sid}`: Delete a Recording CompositionHook resource identified by a CompositionHook SID.
- `FetchCompositionSettings` — `GET /v1/CompositionSettings/Default`
- `CreateCompositionSettings` — `POST /v1/CompositionSettings/Default`
- `ListComposition` — `GET /v1/Compositions`: List of all Recording compositions.
- `CreateComposition` — `POST /v1/Compositions`
- `FetchComposition` — `GET /v1/Compositions/{Sid}`: Returns a single Composition resource identified by a Composition SID.
- `DeleteComposition` — `DELETE /v1/Compositions/{Sid}`: Delete a Recording Composition resource identified by a Composition SID.
- `FetchRecordingSettings` — `GET /v1/RecordingSettings/Default`
- `CreateRecordingSettings` — `POST /v1/RecordingSettings/Default`
- `ListRecording` — `GET /v1/Recordings`: List of all Track recordings.
- `FetchRecording` — `GET /v1/Recordings/{Sid}`: Returns a single Recording resource identified by a Recording SID.
- `DeleteRecording` — `DELETE /v1/Recordings/{Sid}`: Delete a Recording resource identified by a Recording SID.
- `ListRoom` — `GET /v1/Rooms`
- `CreateRoom` — `POST /v1/Rooms`
- `ListRoomParticipant` — `GET /v1/Rooms/{RoomSid}/Participants`
- `ListRoomParticipantPublishedTrack` — `GET /v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks`: Returns a list of tracks associated with a given Participant.
- `FetchRoomParticipantPublishedTrack` — `GET /v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/PublishedTracks/{Sid}`: Returns a single Track resource represented by TrackName or SID.
- `FetchRoomParticipantSubscribeRule` — `GET /v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules`: Returns a list of Subscribe Rules for the Participant.
- `UpdateRoomParticipantSubscribeRule` — `POST /v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribeRules`: Update the Subscribe Rules for the Participant
- `ListRoomParticipantSubscribedTrack` — `GET /v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks`: Returns a list of tracks that are subscribed for the participant.
- `FetchRoomParticipantSubscribedTrack` — `GET /v1/Rooms/{RoomSid}/Participants/{ParticipantSid}/SubscribedTracks/{Sid}`: Returns a single Track resource represented by tracksid.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_video_v1-1.55.0-openapi/`.
