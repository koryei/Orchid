---
name: apisguru-apis-sportsdata-io-golf-v2-1-0-openapi
description: Call the Golf v2 API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-golf-v2-1.0-openapi. Use when a task mentions Golf v2 or operations such as CurrentSeason, DfsSlates, Injuries.
---

# Golf v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Golf v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-golf-v2-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-golf-v2-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/golf/v2`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (15)

- `CurrentSeason` — `GET /{format}/CurrentSeason`: Current Season
- `DfsSlates` — `GET /{format}/DfsSlatesByTournament/{tournamentid}`: DFS Slates
- `Injuries` — `GET /{format}/Injuries`: Injuries
- `InjuriesHistorical` — `GET /{format}/InjuriesByHistorical`: Injuries (Historical)
- `Leaderboard` — `GET /{format}/Leaderboard/{tournamentid}`: Leaderboard
- `News` — `GET /{format}/News`: News
- `NewsByDate` — `GET /{format}/NewsByDate/{date}`: News by Date
- `NewsByPlayer` — `GET /{format}/NewsByPlayerID/{playerid}`: News by Player
- `Player` — `GET /{format}/Player/{playerid}`: Player
- `PlayerSeasonStatsWWorldGolfRankings` — `GET /{format}/PlayerSeasonStats/{season}`: Player Season Stats (w/ World Golf Rankings)
- `PlayerTournamentProjectedStatsWDraftkingsSalaries` — `GET /{format}/PlayerTournamentProjectionStats/{tournamentid}`: Player Tournament Projected Stats (w/ DraftKings Salaries)
- `PlayerTournamentStatsByPlayer` — `GET /{format}/PlayerTournamentStatsByPlayer/{tournamentid}/{playerid}`: Player Tournament Stats By Player
- `Players` — `GET /{format}/Players`: Players
- `Schedule` — `GET /{format}/Tournaments`: Schedule
- `ScheduleBySeason` — `GET /{format}/Tournaments/{season}`: Schedule by Season

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-golf-v2-1.0-openapi/`.
