---
name: apisguru-apis-sportsdata-io-nhl-v3-stats-1-0-openapi
description: Call the NHL v3 Stats API (version 1.0, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nhl-v3-stats-1.0-openapi. Use when a task mentions NHL v3 Stats or operations such as TeamsAll, AreGamesInProgress, BoxScore.
---

# NHL v3 Stats

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NHL v3 Stats API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nhl-v3-stats-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nhl-v3-stats-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nhl/stats`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (25 of 30 shown)

- `TeamsAll` — `GET /{format}/AllTeams`: Teams (All)
- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `BoxScore` — `GET /{format}/BoxScore/{gameid}`: Box Score
- `BoxScoresByDate` — `GET /{format}/BoxScores/{date}`: Box Scores by Date
- `BoxScoresByDateDelta` — `GET /{format}/BoxScoresDelta/{date}/{minutes}`: Box Scores by Date Delta
- `CurrentSeason` — `GET /{format}/CurrentSeason`: Current Season
- `DfsSlatesByDate` — `GET /{format}/DfsSlatesByDate/{date}`: DFS Slates by Date
- `PlayerDetailsByFreeAgent` — `GET /{format}/FreeAgents`: Player Details by Free Agent
- `Schedules` — `GET /{format}/Games/{season}`: Schedules
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `LineCombinationsBySeason` — `GET /{format}/LinesBySeason/{season}`: Line Combinations by Season
- `News` — `GET /{format}/News`: News
- `NewsByDate` — `GET /{format}/NewsByDate/{date}`: News by Date
- `NewsByPlayer` — `GET /{format}/NewsByPlayerID/{playerid}`: News by Player
- `PlayerDetailsByPlayer` — `GET /{format}/Player/{playerid}`: Player Details by Player
- `PlayerGameStatsByDate` — `GET /{format}/PlayerGameStatsByDate/{date}`: Player Game Stats by Date
- `PlayerGameStatsByPlayer` — `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}`: Player Game Stats by Player
- `PlayerGameLogsBySeason` — `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}`: Player Game Logs By Season
- `PlayerSeasonStats` — `GET /{format}/PlayerSeasonStats/{season}`: Player Season Stats
- `PlayerSeasonStatsByPlayer` — `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}`: Player Season Stats By Player
- `PlayerSeasonStatsByTeam` — `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}`: Player Season Stats by Team
- `PlayerDetailsByActive` — `GET /{format}/Players`: Player Details by Active
- `PlayersByTeam` — `GET /{format}/Players/{team}`: Players by Team
- `Stadiums` — `GET /{format}/Stadiums`: Stadiums
- `Standings` — `GET /{format}/Standings/{season}`: Standings

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nhl-v3-stats-1.0-openapi/`.
