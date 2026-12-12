---
name: apisguru-apis-sportsdata-io-cfb-v3-scores-1-0-openapi
description: Call the CFB v3 Scores API (version 1.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-cfb-v3-scores-1.0-openapi. Use when a task mentions CFB v3 Scores or operations such as AreGamesInProgress, CurrentSeason, CurrentSeasonDetails.
---

# CFB v3 Scores

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CFB v3 Scores API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-cfb-v3-scores-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-cfb-v3-scores-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/cfb/scores`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (22)

- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `CurrentSeason` — `GET /{format}/CurrentSeason`: Current Season
- `CurrentSeasonDetails` — `GET /{format}/CurrentSeasonDetails`: Current Season Details
- `CurrentSeasontype` — `GET /{format}/CurrentSeasonType`: Current SeasonType
- `CurrentWeek` — `GET /{format}/CurrentWeek`: Current Week
- `Schedules` — `GET /{format}/Games/{season}`: Schedules
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `GamesByWeek` — `GET /{format}/GamesByWeek/{season}/{week}`: Games by Week
- `InjuredPlayers` — `GET /{format}/InjuredPlayers`: Injured Players
- `ConferenceHierarchyWithTeams` — `GET /{format}/LeagueHierarchy`: Conference Hierarchy (with Teams)
- `PlayerDetailsByPlayer` — `GET /{format}/Player/{playerid}`: Player Details By Player
- `PlayerDetailsByActive` — `GET /{format}/Players`: Player Details By Active
- `PlayerDetailsByTeam` — `GET /{format}/Players/{team}`: Player Details by Team
- `PlayersByTeamBasic` — `GET /{format}/PlayersBasic/{team}`: Players by Team (Basic)
- `SchedulesBasic` — `GET /{format}/SchedulesBasic/{season}`: Schedules (Basic)
- `GamesByWeekBasic` — `GET /{format}/ScoresBasic/{season}/{week}`: Games by Week (Basic)
- `Stadiums` — `GET /{format}/Stadiums`: Stadiums
- `TeamGameLogsBySeason` — `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}`: Team Game Logs By Season
- `TeamGameStatsByWeek` — `GET /{format}/TeamGameStatsByWeek/{season}/{week}`: Team Game Stats by Week
- `TeamSeasonStatsStandings` — `GET /{format}/TeamSeasonStats/{season}`: Team Season Stats & Standings
- `Teams` — `GET /{format}/Teams`: Teams
- `TeamsBasic` — `GET /{format}/TeamsBasic`: Teams (Basic)

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-cfb-v3-scores-1.0-openapi/`.
