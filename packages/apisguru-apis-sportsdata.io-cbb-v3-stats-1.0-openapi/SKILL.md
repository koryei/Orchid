---
name: apisguru-apis-sportsdata-io-cbb-v3-stats-1-0-openapi
description: Call the CBB v3 Stats API (version 1.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-cbb-v3-stats-1.0-openapi. Use when a task mentions CBB v3 Stats or operations such as AreGamesInProgress, BoxScore, BoxScoresByDate.
---

# CBB v3 Stats

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CBB v3 Stats API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-cbb-v3-stats-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-cbb-v3-stats-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/cbb/stats`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (25 of 26 shown)

- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `BoxScore` — `GET /{format}/BoxScore/{gameid}`: Box Score
- `BoxScoresByDate` — `GET /{format}/BoxScores/{date}`: Box Scores by Date
- `BoxScoresByDateDelta` — `GET /{format}/BoxScoresDelta/{date}/{minutes}`: Box Scores by Date Delta
- `CurrentSeason` — `GET /{format}/CurrentSeason`: Current Season
- `Schedules` — `GET /{format}/Games/{season}`: Schedules
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `InjuredPlayers` — `GET /{format}/InjuredPlayers`: Injured Players
- `LeagueHierarchy` — `GET /{format}/LeagueHierarchy`: League Hierarchy
- `PlayerDetailsByPlayer` — `GET /{format}/Player/{playerid}`: Player Details by Player
- `ProjectedPlayerGameStatsByDate` — `GET /{format}/PlayerGameProjectionStatsByDate/{date}`: Projected Player Game Stats by Date
- `ProjectedPlayerGameStatsByPlayer` — `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}`: Projected Player Game Stats by Player
- `PlayerGameStatsByDate` — `GET /{format}/PlayerGameStatsByDate/{date}`: Player Game Stats by Date
- `PlayerGameStatsByPlayer` — `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}`: Player Game Stats by Player
- `PlayerGameLogsBySeason` — `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}`: Player Game Logs By Season
- `PlayerSeasonStats` — `GET /{format}/PlayerSeasonStats/{season}`: Player Season Stats
- `PlayerSeasonStatsByPlayer` — `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}`: Player Season Stats By Player
- `PlayerSeasonStatsByTeam` — `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}`: Player Season Stats by Team
- `PlayerDetailsByActive` — `GET /{format}/Players`: Player Details by Active
- `PlayerDetailsByTeam` — `GET /{format}/Players/{team}`: Player Details by Team
- `Stadiums` — `GET /{format}/Stadiums`: Stadiums
- `TeamGameStatsByDate` — `GET /{format}/TeamGameStatsByDate/{date}`: Team Game Stats by Date
- `TeamGameLogsBySeason` — `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}`: Team Game Logs By Season
- `TeamSeasonStats` — `GET /{format}/TeamSeasonStats/{season}`: Team Season Stats
- `TournamentHierarchy` — `GET /{format}/Tournament/{season}`: Tournament Hierarchy

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-cbb-v3-stats-1.0-openapi/`.
