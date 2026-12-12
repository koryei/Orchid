---
name: apisguru-apis-wowza-com-1-swagger
description: Call the Wowza Streaming Cloud REST API Reference Documentation API (version 1, 104 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wowza.com-1-swagger. Use when a task mentions Wowza Streaming Cloud REST API Reference Documentation or operations such as specs, listLiveStreams, createLiveStream.
---

# Wowza Streaming Cloud REST API Reference Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wowza Streaming Cloud REST API Reference Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wowza.com-1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wowza.com-1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api-sandbox.cloud.wowza.com/api/v1`.
4. Authentication: API key (`wsc-access-key`), API key (`wsc-api-key`).

## Operations (25 of 104 shown)

- `specs` — `GET /api/v1/specs`: Fetch Swagger information
- `listLiveStreams` — `GET /live_streams`: Fetch all live streams
- `createLiveStream` — `POST /live_streams`: Create a live stream
- `showLiveStream` — `GET /live_streams/{id}`: Fetch a live stream
- `deleteLiveStream` — `DELETE /live_streams/{id}`: Delete a live stream
- `updateLiveStream` — `PATCH /live_streams/{id}`: Update a live stream
- `regenerateConnectionCodeLiveStream` — `PUT /live_streams/{id}/regenerate_connection_code`: Regenerate the connection code for a live stream
- `resetLiveStream` — `PUT /live_streams/{id}/reset`: Reset a live stream
- `startLiveStream` — `PUT /live_streams/{id}/start`: Start a live stream
- `showLiveStreamState` — `GET /live_streams/{id}/state`: Fetch the state of a live stream
- `showLiveStreamStats` — `GET /live_streams/{id}/stats`: Fetch metrics for an active live stream
- `stopLiveStream` — `PUT /live_streams/{id}/stop`: Stop a live stream
- `showLiveStreamThumbnailUrl` — `GET /live_streams/{id}/thumbnail_url`: Fetch the thumbnail URL of a live stream
- `listPlayers` — `GET /players`: Fetch all players
- `showPlayer` — `GET /players/{id}`: Fetch a player
- `updatePlayer` — `PATCH /players/{id}`: Update a player
- `requestPlayerRebuild` — `POST /players/{id}/rebuild`: Rebuild player code
- `showPlayerState` — `GET /players/{id}/state`: Fetch the state of a player
- `listPlayerUrls` — `GET /players/{player_id}/urls`: Fetch all player URLs
- `createPlayerUrl` — `POST /players/{player_id}/urls`: Create a player URL
- `showPlayerUrl` — `GET /players/{player_id}/urls/{id}`: Fetch a player URL
- `deletePlayerUrl` — `DELETE /players/{player_id}/urls/{id}`: Delete a player URL
- `updatePlayerUrl` — `PATCH /players/{player_id}/urls/{id}`: Update a player URL
- `listRecordings` — `GET /recordings`: Fetch all recordings
- `showRecording` — `GET /recordings/{id}`: Fetch a recording

## Verify

Run `bun test` inside `packages/apisguru-apis-wowza.com-1-swagger/`.
