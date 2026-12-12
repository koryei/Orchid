---
name: apisguru-apis-sportsdata-io-nba-v3-scores-1-0-openapi
description: Call the NBA v3 Scores API (version 1.0, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi. Use when a task mentions NBA v3 Scores or operations such as TeamsAll, AreGamesInProgress, CurrentSeason.
---

# NBA v3 Scores

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NBA v3 Scores API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nba/scores`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (23)

- `TeamsAll` — `GET /{format}/AllTeams`: Teams (All)
- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `CurrentSeason` — `GET /{format}/CurrentSeason`: Current Season
- `DepthCharts` — `GET /{format}/DepthCharts`: Depth Charts
- `PlayerDetailsByFreeAgent` — `GET /{format}/FreeAgents`: Player Details by Free Agent
- `Schedules` — `GET /{format}/Games/{season}`: Schedules
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `News` — `GET /{format}/News`: News
- `NewsByDate` — `GET /{format}/NewsByDate/{date}`: News by Date
- `NewsByPlayer` — `GET /{format}/NewsByPlayerID/{playerid}`: News by Player
- `PlayerDetailsByPlayer` — `GET /{format}/Player/{playerid}`: Player Details by Player
- `PlayerDetailsByActive` — `GET /{format}/Players`: Player Details by Active
- `PlayersByTeam` — `GET /{format}/Players/{team}`: Players by Team
- `PlayersByTeamBasic` — `GET /{format}/PlayersBasic/{team}`: Players by Team (Basic)
- `Referees` — `GET /{format}/Referees`: Referees
- `SchedulesBasic` — `GET /{format}/SchedulesBasic/{season}`: Schedules (Basic)
- `GamesByDateBasic` — `GET /{format}/ScoresBasic/{date}`: Games by Date (Basic)
- `Stadiums` — `GET /{format}/Stadiums`: Stadiums
- `Standings` — `GET /{format}/Standings/{season}`: Standings
- `TeamGameStatsByDate` — `GET /{format}/TeamGameStatsByDate/{date}`: Team Game Stats by Date
- `TeamGameLogsBySeason` — `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}`: Team Game Logs By Season
- `TeamSeasonStats` — `GET /{format}/TeamSeasonStats/{season}`: Team Season Stats
- `TeamsActive` — `GET /{format}/teams`: Teams (Active)

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi/`.
