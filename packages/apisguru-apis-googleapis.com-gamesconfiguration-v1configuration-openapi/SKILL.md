---
name: apisguru-apis-googleapis-com-gamesconfiguration-v1configur-189b4
description: Call the Google Play Game Services Publishing API API (version v1configuration, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gamesconfiguration-v1configuration-openapi. Use when a task mentions Google Play Game Services Publishing API or operations such as gamesConfiguration.achievementConfigurations.get, gamesConfiguration.achievementConfigurations.update, gamesConfiguration.achievementConfigurations.delete.
---

# Google Play Game Services Publishing API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Game Services Publishing API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gamesconfiguration-v1configuration-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gamesconfiguration-v1configuration-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gamesconfiguration.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `gamesConfiguration.achievementConfigurations.get` — `GET /games/v1configuration/achievements/{achievementId}`: Retrieves the metadata of the achievement configuration with the given ID.
- `gamesConfiguration.achievementConfigurations.update` — `PUT /games/v1configuration/achievements/{achievementId}`: Update the metadata of the achievement configuration with the given ID.
- `gamesConfiguration.achievementConfigurations.delete` — `DELETE /games/v1configuration/achievements/{achievementId}`: Delete the achievement configuration with the given ID.
- `gamesConfiguration.achievementConfigurations.list` — `GET /games/v1configuration/applications/{applicationId}/achievements`: Returns a list of the achievement configurations in this application.
- `gamesConfiguration.achievementConfigurations.insert` — `POST /games/v1configuration/applications/{applicationId}/achievements`: Insert a new achievement configuration in this application.
- `gamesConfiguration.leaderboardConfigurations.list` — `GET /games/v1configuration/applications/{applicationId}/leaderboards`: Returns a list of the leaderboard configurations in this application.
- `gamesConfiguration.leaderboardConfigurations.insert` — `POST /games/v1configuration/applications/{applicationId}/leaderboards`: Insert a new leaderboard configuration in this application.
- `gamesConfiguration.leaderboardConfigurations.get` — `GET /games/v1configuration/leaderboards/{leaderboardId}`: Retrieves the metadata of the leaderboard configuration with the given ID.
- `gamesConfiguration.leaderboardConfigurations.update` — `PUT /games/v1configuration/leaderboards/{leaderboardId}`: Update the metadata of the leaderboard configuration with the given ID.
- `gamesConfiguration.leaderboardConfigurations.delete` — `DELETE /games/v1configuration/leaderboards/{leaderboardId}`: Delete the leaderboard configuration with the given ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gamesconfiguration-v1configuration-openapi/`.
