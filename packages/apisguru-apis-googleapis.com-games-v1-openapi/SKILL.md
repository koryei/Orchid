---
name: apisguru-apis-googleapis-com-games-v1-openapi
description: Call the Google Play Game Services API (version v1, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-games-v1-openapi. Use when a task mentions Google Play Game Services or operations such as games.achievementDefinitions.list, games.achievements.updateMultiple, games.achievements.increment.
---

# Google Play Game Services

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Game Services API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-games-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-games-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://games.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 35 shown)

- `games.achievementDefinitions.list` — `GET /games/v1/achievements`: Lists all the achievement definitions for your application.
- `games.achievements.updateMultiple` — `POST /games/v1/achievements/updateMultiple`: Updates multiple achievements for the currently authenticated player.
- `games.achievements.increment` — `POST /games/v1/achievements/{achievementId}/increment`: Increments the steps of the achievement with the given ID for the currently authenticated player.
- `games.achievements.reveal` — `POST /games/v1/achievements/{achievementId}/reveal`: Sets the state of the achievement with the given ID to REVEALED for the currently authenticated…
- `games.achievements.setStepsAtLeast` — `POST /games/v1/achievements/{achievementId}/setStepsAtLeast`: Sets the steps for the currently authenticated player towards unlocking an achievement.
- `games.achievements.unlock` — `POST /games/v1/achievements/{achievementId}/unlock`: Unlocks this achievement for the currently authenticated player.
- `games.applications.getEndPoint` — `POST /games/v1/applications/getEndPoint`: Returns a URL for the requested end point type.
- `games.applications.played` — `POST /games/v1/applications/played`: Indicate that the currently authenticated user is playing your application.
- `games.applications.get` — `GET /games/v1/applications/{applicationId}`: Retrieves the metadata of the application with the given ID.
- `games.applications.verify` — `GET /games/v1/applications/{applicationId}/verify`: Verifies the auth token provided with this request is for the application with the specified ID…
- `games.events.listDefinitions` — `GET /games/v1/eventDefinitions`: Returns a list of the event definitions in this application.
- `games.events.listByPlayer` — `GET /games/v1/events`: Returns a list showing the current progress on events in this application for the currently…
- `games.events.record` — `POST /games/v1/events`: Records a batch of changes to the number of times events have occurred for the currently…
- `games.leaderboards.list` — `GET /games/v1/leaderboards`: Lists all the leaderboard metadata for your application.
- `games.scores.submitMultiple` — `POST /games/v1/leaderboards/scores`: Submits multiple scores to leaderboards.
- `games.leaderboards.get` — `GET /games/v1/leaderboards/{leaderboardId}`: Retrieves the metadata of the leaderboard with the given ID.
- `games.scores.submit` — `POST /games/v1/leaderboards/{leaderboardId}/scores`: Submits a score to the specified leaderboard.
- `games.scores.list` — `GET /games/v1/leaderboards/{leaderboardId}/scores/{collection}`: Lists the scores in a leaderboard, starting from the top.
- `games.scores.listWindow` — `GET /games/v1/leaderboards/{leaderboardId}/window/{collection}`: Lists the scores in a leaderboard around (and including) a player's score.
- `games.metagame.getMetagameConfig` — `GET /games/v1/metagameConfig`: Return the metagame configuration data for the calling application.
- `games.players.getMultipleApplicationPlayerIds` — `GET /games/v1/players/me/multipleApplicationPlayerIds`: Get the application player ids for the currently authenticated player across all requested games…
- `games.players.list` — `GET /games/v1/players/me/players/{collection}`: Get the collection of players for the currently authenticated user.
- `games.players.getScopedPlayerIds` — `GET /games/v1/players/me/scopedIds`: Retrieves scoped player identifiers for currently authenticated user.
- `games.players.get` — `GET /games/v1/players/{playerId}`: Retrieves the Player resource with the given ID.
- `games.achievements.list` — `GET /games/v1/players/{playerId}/achievements`: Lists the progress for all your application's achievements for the currently authenticated player.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-games-v1-openapi/`.
