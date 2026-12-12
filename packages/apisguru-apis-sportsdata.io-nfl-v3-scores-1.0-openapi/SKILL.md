---
name: apisguru-apis-sportsdata-io-nfl-v3-scores-1-0-openapi
description: Call the NFL v3 Scores API (version 1.0, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nfl-v3-scores-1.0-openapi. Use when a task mentions NFL v3 Scores or operations such as TeamsAll, AreGamesInProgress, ByeWeeks.
---

# NFL v3 Scores

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NFL v3 Scores API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nfl-v3-scores-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nfl-v3-scores-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nfl/scores`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (25 of 40 shown)

- `TeamsAll` — `GET /{format}/AllTeams`: Teams (All)
- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `ByeWeeks` — `GET /{format}/Byes/{season}`: Bye Weeks
- `SeasonCurrent` — `GET /{format}/CurrentSeason`: Season Current
- `WeekCurrent` — `GET /{format}/CurrentWeek`: Week Current
- `DepthCharts` — `GET /{format}/DepthCharts`: Depth Charts
- `PlayerDetailsByFreeAgents` — `GET /{format}/FreeAgents`: Player Details by Free Agents
- `GameStatsBySeasonDeprecatedUseTeamGameStatsInstead` — `GET /{format}/GameStats/{season}`: Game Stats by Season (Deprecated, use Team Game Stats instead)
- `GameStatsByWeekDeprecatedUseTeamGameStatsInstead` — `GET /{format}/GameStatsByWeek/{season}/{week}`: Game Stats by Week (Deprecated, use Team Game Stats instead)
- `SeasonLastCompleted` — `GET /{format}/LastCompletedSeason`: Season Last Completed
- `WeekLastCompleted` — `GET /{format}/LastCompletedWeek`: Week Last Completed
- `News` — `GET /{format}/News`: News
- `NewsByDate` — `GET /{format}/NewsByDate/{date}`: News by Date
- `NewsByPlayer` — `GET /{format}/NewsByPlayerID/{playerid}`: News by Player
- `NewsByTeam` — `GET /{format}/NewsByTeam/{team}`: News by Team
- `XPing` — `GET /{format}/Ping/{seconds}`: X Ping
- `PlayerDetailsByPlayer` — `GET /{format}/Player/{playerid}`: Player Details by Player
- `PlayerDetailsByAvailable` — `GET /{format}/Players`: Player Details by Available
- `PlayerDetailsByTeam` — `GET /{format}/Players/{team}`: Player Details by Team
- `PlayersByTeamBasic` — `GET /{format}/PlayersBasic/{team}`: Players by Team (Basic)
- `Referees` — `GET /{format}/Referees`: Referees
- `PlayerDetailsByRookieDraftYear` — `GET /{format}/Rookies/{season}`: Player Details by Rookie Draft Year
- `Schedule` — `GET /{format}/Schedules/{season}`: Schedule
- `ScheduleBasic` — `GET /{format}/SchedulesBasic/{season}`: Schedule (Basic)
- `ScoresBySeason` — `GET /{format}/Scores/{season}`: Scores by Season

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nfl-v3-scores-1.0-openapi/`.
