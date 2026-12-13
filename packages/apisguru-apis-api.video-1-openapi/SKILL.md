---
name: apisguru-apis-api-video-1-openapi
description: Call the api.video API (version 1, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-api.video-1-openapi. Use when a task mentions api.video or operations such as GETaccount, GETanalytics-live-streams-liveStreamId, GETanalytics-sessions-sessionId-events.
---

# api.video

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the api.video API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-api.video-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-api.video-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ws.api.video`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (25 of 47 shown)

- `GETaccount` — `GET /account`: Show account
- `GETanalytics-live-streams-liveStreamId` — `GET /analytics/live-streams/{liveStreamId}`: List live stream player sessions
- `GETanalytics-sessions-sessionId-events` — `GET /analytics/sessions/{sessionId}/events`: List player session events
- `GETanalytics-videos-videoId` — `GET /analytics/videos/{videoId}`: List video player sessions
- `POSTauth-api-key` — `POST /auth/api-key`: Authenticate
- `POSTauth-refresh` — `POST /auth/refresh`: Refresh token
- `GETlive-streams` — `GET /live-streams`: List all live streams
- `POSTlive-streams` — `POST /live-streams`: Create live stream
- `GETlive-streams-liveStreamId` — `GET /live-streams/{liveStreamId}`: Show live stream
- `DELETElive-streams-liveStreamId` — `DELETE /live-streams/{liveStreamId}`: Delete a live stream
- `PATCHlive-streams-liveStreamId` — `PATCH /live-streams/{liveStreamId}`: Update a live stream
- `POSTlive-streams-liveStreamId-thumbnail` — `POST /live-streams/{liveStreamId}/thumbnail`: Upload a thumbnail
- `DELETElive-streams-liveStreamId-thumbnail` — `DELETE /live-streams/{liveStreamId}/thumbnail`: Delete a thumbnail
- `GETplayers` — `GET /players`: List all players
- `POSTplayers` — `POST /players`: Create a player
- `GETplayers-playerId` — `GET /players/{playerId}`: Show a player
- `DELETEplayers-playerId` — `DELETE /players/{playerId}`: Delete a player
- `PATCHplayers-playerId` — `PATCH /players/{playerId}`: Update a player
- `POSTplayers-playerId-logo` — `POST /players/{playerId}/logo`: Upload a logo
- `DELETEplayers-playerId-logo` — `DELETE /players/{playerId}/logo`: Delete logo
- `POSTupload` — `POST /upload`: Upload with an upload token
- `GETupload-tokens` — `GET /upload-tokens`: List all active upload tokens.
- `POSTupload-tokens` — `POST /upload-tokens`: Generate an upload token
- `GETupload-tokens-uploadToken` — `GET /upload-tokens/{uploadToken}`: Show upload token
- `DELETEupload-tokens-uploadToken` — `DELETE /upload-tokens/{uploadToken}`: Delete an upload token

## Verify

Run `bun test` inside `packages/apisguru-apis-api.video-1-openapi/`.
