---
name: apisguru-apis-amazonaws-com-ivs-realtime-2020-07-14-openapi
description: Call the Amazon Interactive Video Service RealTime API (version 2020-07-14, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ivs-realtime-2020-07-14-openapi. Use when a task mentions Amazon Interactive Video Service RealTime or operations such as CreateParticipantToken, CreateStage, DeleteStage.
---

# Amazon Interactive Video Service RealTime

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Interactive Video Service RealTime API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ivs-realtime-2020-07-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ivs-realtime-2020-07-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ivsrealtime.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (15)

- `CreateParticipantToken` — `POST /CreateParticipantToken`: Creates an additional token for a specified stage.
- `CreateStage` — `POST /CreateStage`: Creates a new stage (and optionally participant tokens).
- `DeleteStage` — `POST /DeleteStage`: Shuts down and deletes the specified stage (disconnecting all participants).
- `DisconnectParticipant` — `POST /DisconnectParticipant`: Disconnects a specified participant and revokes the participant permanently from a specified stage.
- `GetParticipant` — `POST /GetParticipant`: Gets information about the specified participant token.
- `GetStage` — `POST /GetStage`: Gets information for the specified stage.
- `GetStageSession` — `POST /GetStageSession`: Gets information for the specified stage session.
- `ListParticipantEvents` — `POST /ListParticipantEvents`: Lists events for a specified participant that occurred during a specified stage session.
- `ListParticipants` — `POST /ListParticipants`: Lists all participants in a specified stage session.
- `ListStageSessions` — `POST /ListStageSessions`: Gets all sessions for a specified stage.
- `ListStages` — `POST /ListStages`: Gets summary information about all stages in your account, in the AWS region where the API request…
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Gets information about AWS tags for the specified ARN.
- `TagResource` — `POST /tags/{resourceArn}`: Adds or updates tags for the AWS resource with the specified ARN.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from the resource with the specified ARN.
- `UpdateStage` — `POST /UpdateStage`: Updates a stage’s configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ivs-realtime-2020-07-14-openapi/`.
