---
name: apisguru-apis-googleapis-com-gamesmanagement-v1management-c8e84
description: Call the Google Play Game Management API (version v1management, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gamesmanagement-v1management-openapi. Use when a task mentions Google Play Game Management or operations such as gamesManagement.achievements.resetAll, gamesManagement.achievements.resetAllForAllPlayers, gamesManagement.achievements.resetMultipleForAllPlayers.
---

# Google Play Game Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Play Game Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gamesmanagement-v1management-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gamesmanagement-v1management-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gamesmanagement.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `gamesManagement.achievements.resetAll` — `POST /games/v1management/achievements/reset`: Resets all achievements for the currently authenticated player for your application.
- `gamesManagement.achievements.resetAllForAllPlayers` — `POST /games/v1management/achievements/resetAllForAllPlayers`: Resets all draft achievements for all players.
- `gamesManagement.achievements.resetMultipleForAllPlayers` — `POST /games/v1management/achievements/resetMultipleForAllPlayers`: Resets achievements with the given IDs for all players.
- `gamesManagement.achievements.reset` — `POST /games/v1management/achievements/{achievementId}/reset`: Resets the achievement with the given ID for the currently authenticated player.
- `gamesManagement.achievements.resetForAllPlayers` — `POST /games/v1management/achievements/{achievementId}/resetForAllPlayers`: Resets the achievement with the given ID for all players.
- `gamesManagement.applications.listHidden` — `GET /games/v1management/applications/{applicationId}/players/hidden`: Get the list of players hidden from the given application.
- `gamesManagement.players.hide` — `POST /games/v1management/applications/{applicationId}/players/hidden/{playerId}`: Hide the given player's leaderboard scores from the given application.
- `gamesManagement.players.unhide` — `DELETE /games/v1management/applications/{applicationId}/players/hidden/{playerId}`: Unhide the given player's leaderboard scores from the given application.
- `gamesManagement.events.resetAll` — `POST /games/v1management/events/reset`: Resets all player progress on all events for the currently authenticated player.
- `gamesManagement.events.resetAllForAllPlayers` — `POST /games/v1management/events/resetAllForAllPlayers`: Resets all draft events for all players.
- `gamesManagement.events.resetMultipleForAllPlayers` — `POST /games/v1management/events/resetMultipleForAllPlayers`: Resets events with the given IDs for all players.
- `gamesManagement.events.reset` — `POST /games/v1management/events/{eventId}/reset`: Resets all player progress on the event with the given ID for the currently authenticated player.
- `gamesManagement.events.resetForAllPlayers` — `POST /games/v1management/events/{eventId}/resetForAllPlayers`: Resets the event with the given ID for all players.
- `gamesManagement.scores.reset` — `POST /games/v1management/leaderboards/{leaderboardId}/scores/reset`: Resets scores for the leaderboard with the given ID for the currently authenticated player.
- `gamesManagement.scores.resetForAllPlayers` — `POST /games/v1management/leaderboards/{leaderboardId}/scores/resetForAllPlayers`: Resets scores for the leaderboard with the given ID for all players.
- `gamesManagement.scores.resetAll` — `POST /games/v1management/scores/reset`: Resets all scores for all leaderboards for the currently authenticated players.
- `gamesManagement.scores.resetAllForAllPlayers` — `POST /games/v1management/scores/resetAllForAllPlayers`: Resets scores for all draft leaderboards for all players.
- `gamesManagement.scores.resetMultipleForAllPlayers` — `POST /games/v1management/scores/resetMultipleForAllPlayers`: Resets scores for the leaderboards with the given IDs for all players.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gamesmanagement-v1management-openapi/`.
