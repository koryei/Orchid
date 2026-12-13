---
name: apisguru-apis-amazonaws-com-nimble-2020-08-01-openapi
description: Call the AmazonNimbleStudio API (version 2020-08-01, 49 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-nimble-2020-08-01-openapi. Use when a task mentions AmazonNimbleStudio or operations such as ListEulaAcceptances, AcceptEulas, ListLaunchProfiles.
---

# AmazonNimbleStudio

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AmazonNimbleStudio API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-nimble-2020-08-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-nimble-2020-08-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://nimble.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 49 shown)

- `ListEulaAcceptances` — `GET /2020-08-01/studios/{studioId}/eula-acceptances`: List EULA acceptances.
- `AcceptEulas` — `POST /2020-08-01/studios/{studioId}/eula-acceptances`: Accept EULAs.
- `ListLaunchProfiles` — `GET /2020-08-01/studios/{studioId}/launch-profiles`: List all the launch profiles a studio.
- `CreateLaunchProfile` — `POST /2020-08-01/studios/{studioId}/launch-profiles`: Create a launch profile.
- `ListStreamingImages` — `GET /2020-08-01/studios/{studioId}/streaming-images`: List the streaming image resources available to this studio.
- `CreateStreamingImage` — `POST /2020-08-01/studios/{studioId}/streaming-images`: Creates a streaming image resource in a studio.
- `ListStreamingSessions` — `GET /2020-08-01/studios/{studioId}/streaming-sessions`: Lists the streaming sessions in a studio.
- `CreateStreamingSession` — `POST /2020-08-01/studios/{studioId}/streaming-sessions`: Creates a streaming session in a studio.
- `CreateStreamingSessionStream` — `POST /2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}/streams`: Creates a streaming session stream for a streaming session.
- `ListStudios` — `GET /2020-08-01/studios`: List studios in your Amazon Web Services accounts in the requested Amazon Web Services Region.
- `CreateStudio` — `POST /2020-08-01/studios`: Create a new studio.
- `ListStudioComponents` — `GET /2020-08-01/studios/{studioId}/studio-components`: Lists the StudioComponents in a studio.
- `CreateStudioComponent` — `POST /2020-08-01/studios/{studioId}/studio-components`: Creates a studio component resource.
- `GetLaunchProfile` — `GET /2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}`: Get a launch profile.
- `DeleteLaunchProfile` — `DELETE /2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}`: Permanently delete a launch profile.
- `UpdateLaunchProfile` — `PATCH /2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}`: Update a launch profile.
- `GetLaunchProfileMember` — `GET /2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership/{principalId}`: Get a user persona in launch profile membership.
- `DeleteLaunchProfileMember` — `DELETE /2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership/{principalId}`: Delete a user from launch profile membership.
- `UpdateLaunchProfileMember` — `PATCH /2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership/{principalId}`: Update a user persona in launch profile membership.
- `GetStreamingImage` — `GET /2020-08-01/studios/{studioId}/streaming-images/{streamingImageId}`: Get streaming image.
- `DeleteStreamingImage` — `DELETE /2020-08-01/studios/{studioId}/streaming-images/{streamingImageId}`: Delete streaming image.
- `UpdateStreamingImage` — `PATCH /2020-08-01/studios/{studioId}/streaming-images/{streamingImageId}`: Update streaming image.
- `GetStreamingSession` — `GET /2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}`: Gets StreamingSession resource.
- `DeleteStreamingSession` — `DELETE /2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}`: Deletes streaming session resource.
- `GetStudio` — `GET /2020-08-01/studios/{studioId}`: Get a studio resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-nimble-2020-08-01-openapi/`.
