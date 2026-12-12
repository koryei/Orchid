---
name: apisguru-apis-sportsdata-io-cbb-v3-scores-1-0-openapi
description: Call the CBB v3 Scores API (version 1.0, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-cbb-v3-scores-1.0-openapi. Use when a task mentions CBB v3 Scores or operations such as AreGamesInProgress, CurrentSeason, Schedules.
---

# CBB v3 Scores

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CBB v3 Scores API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-cbb-v3-scores-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-cbb-v3-scores-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/cbb/scores`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (20)

- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `CurrentSeason` — `GET /{format}/CurrentSeason`: Current Season
- `Schedules` — `GET /{format}/Games/{season}`: Schedules
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `InjuredPlayers` — `GET /{format}/InjuredPlayers`: Injured Players
- `LeagueHierarchy` — `GET /{format}/LeagueHierarchy`: League Hierarchy
- `PlayerDetailsByPlayer` — `GET /{format}/Player/{playerid}`: Player Details by Player
- `PlayerDetailsByActive` — `GET /{format}/Players`: Player Details by Active
- `PlayerDetailsByTeam` — `GET /{format}/Players/{team}`: Player Details by Team
- `PlayersByTeamBasic` — `GET /{format}/PlayersBasic/{team}`: Players by Team (Basic)
- `SchedulesBasic` — `GET /{format}/SchedulesBasic/{season}`: Schedules (Basic)
- `GamesByDateBasic` — `GET /{format}/ScoresBasic/{date}`: Games by Date (Basic)
- `Stadiums` — `GET /{format}/Stadiums`: Stadiums
- `TeamGameStatsByDate` — `GET /{format}/TeamGameStatsByDate/{date}`: Team Game Stats by Date
- `TeamGameLogsBySeason` — `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}`: Team Game Logs By Season
- `TeamSchedule` — `GET /{format}/TeamSchedule/{season}/{team}`: Team Schedule
- `TeamSeasonStats` — `GET /{format}/TeamSeasonStats/{season}`: Team Season Stats
- `TeamsBasic` — `GET /{format}/TeamsBasic`: Teams (Basic)
- `TournamentHierarchy` — `GET /{format}/Tournament/{season}`: Tournament Hierarchy
- `Teams` — `GET /{format}/teams`: Teams

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-cbb-v3-scores-1.0-openapi/`.
