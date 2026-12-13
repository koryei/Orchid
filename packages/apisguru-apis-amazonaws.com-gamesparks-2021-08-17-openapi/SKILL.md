---
name: apisguru-apis-amazonaws-com-gamesparks-2021-08-17-openapi
description: Call the GameSparks API (version 2021-08-17, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-gamesparks-2021-08-17-openapi. Use when a task mentions GameSparks or operations such as ListGames, CreateGame, ListSnapshots.
---

# GameSparks

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GameSparks API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-gamesparks-2021-08-17-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-gamesparks-2021-08-17-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://gamesparks.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `ListGames` — `GET /game`: Gets a paginated list of games.
- `CreateGame` — `POST /game`: Creates a new game with an empty configuration.
- `ListSnapshots` — `GET /game/{GameName}/snapshot`: Gets a paginated list of snapshot summaries from the game.
- `CreateSnapshot` — `POST /game/{GameName}/snapshot`: Creates a snapshot of the game configuration.
- `ListStages` — `GET /game/{GameName}/stage`: Gets a paginated list of stage summaries from the game.
- `CreateStage` — `POST /game/{GameName}/stage`: Creates a new stage for stage-by-stage game development and deployment.
- `GetGame` — `GET /game/{GameName}`: Gets details about a game.
- `DeleteGame` — `DELETE /game/{GameName}`: Deletes a game.
- `UpdateGame` — `PATCH /game/{GameName}`: Updates details of the game.
- `GetStage` — `GET /game/{GameName}/stage/{StageName}`: Gets information about a stage.
- `DeleteStage` — `DELETE /game/{GameName}/stage/{StageName}`: Deletes a stage from a game, along with the associated game runtime.
- `UpdateStage` — `PATCH /game/{GameName}/stage/{StageName}`: Updates the metadata of a stage.
- `DisconnectPlayer` — `POST /runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/disconnect`: Disconnects a player from the game runtime.
- `ExportSnapshot` — `GET /game/{GameName}/snapshot/{SnapshotId}/export`: Exports a game configuration snapshot.
- `GetExtension` — `GET /extension/{Namespace}/{Name}`: Gets details about a specified extension.
- `GetExtensionVersion` — `GET /extension/{Namespace}/{Name}/version/{ExtensionVersion}`: Gets details about a specified extension version.
- `GetGameConfiguration` — `GET /game/{GameName}/configuration`: Gets the configuration of the game.
- `ImportGameConfiguration` — `PUT /game/{GameName}/configuration`: Imports a game configuration.
- `UpdateGameConfiguration` — `PATCH /game/{GameName}/configuration`: Updates one or more sections of the game configuration.
- `GetGeneratedCodeJob` — `GET /game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-job/{JobId}`: Gets details about a job that is generating code for a snapshot.
- `GetPlayerConnectionStatus` — `GET /runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/connection`: Gets the status of a player's connection to the game runtime.
- `GetSnapshot` — `GET /game/{GameName}/snapshot/{SnapshotId}`: Gets a copy of the game configuration in a snapshot.
- `UpdateSnapshot` — `PATCH /game/{GameName}/snapshot/{SnapshotId}`: Updates the metadata of a GameSparks snapshot.
- `GetStageDeployment` — `GET /game/{GameName}/stage/{StageName}/deployment`: Gets information about a stage deployment.
- `StartStageDeployment` — `POST /game/{GameName}/stage/{StageName}/deployment`: Deploys a snapshot to the stage and creates a new game runtime.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-gamesparks-2021-08-17-openapi/`.
