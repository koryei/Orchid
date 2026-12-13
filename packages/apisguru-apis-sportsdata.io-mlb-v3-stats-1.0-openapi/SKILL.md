---
name: apisguru-apis-sportsdata-io-mlb-v3-stats-1-0-openapi
description: Call the MLB v3 Stats API (version 1.0, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-mlb-v3-stats-1.0-openapi. Use when a task mentions MLB v3 Stats or operations such as TeamsAll, AreGamesInProgress, BoxScore.
---

# MLB v3 Stats

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MLB v3 Stats API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete trigger phrases, and what to call for each:

| The user asks something like | SDK method | MCP tool |
|---|---|---|
| "Who is playing right now?" | `areGamesInProgress()` | `are_games_in_progress` |
| "What games are on 2017-JUL-31?" | `gamesByDate("2017-JUL-31")` | `games_by_date` |
| "Show the box score for game 14620" | `boxScore("14620")` | `box_score` |
| "What are the 2024 standings?" | `standings("2024")` | `standings` |
| "List the Yankees roster" | `playersByTeam("NYY")` | `players_by_team` |
| "Season stats for player 10000031" | `playerSeasonStatsByPlayer("2024", "10000031")` | `player_season_stats_by_player` |
| "How did this hitter do against that pitcher?" | `batterVsPitcherStats(hitterid, pitcherid)` | `batter_vs_pitcher_stats` |
| "Latest MLB news" | `news()` | `news` |
| "Which stadiums are there?" | `stadiums()` | `stadiums` |
| "DFS slates for 2017-JUL-31" | `dfsSlatesByDate("2017-JUL-31")` | `dfs_slates_by_date` |
| "Team hitters versus the starting pitcher" | `teamHittingVsStartingPitcher(gameid, team)` | `team_hitters_vs_pitcher` |

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-mlb-v3-stats-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and the `MlbStatsClient` class has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-mlb-v3-stats-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER` exposes them through `callTool(name, input)`.
3. Base URL: `https://azure-api.sportsdata.io/v3/mlb/stats`.
4. Authentication: API key in the `Ocp-Apim-Subscription-Key` header (the default) or the `key` query parameter (`apiKeyIn: "query"`).
5. Response format: every method takes an optional `format`, `"JSON"` (default) or `"XML"`.

## Operations (34)

- `TeamsAll` — `GET /{format}/AllTeams`: Teams (All)
- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `BoxScore` — `GET /{format}/BoxScore/{gameid}`: Box Score
- `BoxScoresByDate` — `GET /{format}/BoxScores/{date}`: Box Scores by Date
- `BoxScoresByDateDelta` — `GET /{format}/BoxScoresDelta/{date}/{minutes}`: Box Scores by Date Delta
- `CurrentSeason` — `GET /{format}/CurrentSeason`: Current Season
- `DfsSlatesByDate` — `GET /{format}/DfsSlatesByDate/{date}`: DFS Slates by Date
- `PlayerDetailsByFreeAgents` — `GET /{format}/FreeAgents`: Player Details by Free Agents
- `Schedules` — `GET /{format}/Games/{season}`: Schedules
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `BatterVsPitcherStats` — `GET /{format}/HitterVsPitcher/{hitterid}/{pitcherid}`: Batter vs. Pitcher Stats
- `News` — `GET /{format}/News`: News
- `NewsByDate` — `GET /{format}/NewsByDate/{date}`: News by Date
- `NewsByPlayer` — `GET /{format}/NewsByPlayerID/{playerid}`: News by Player
- `PlayerDetailsByPlayer` — `GET /{format}/Player/{playerid}`: Player Details by Player
- `PlayerGameStatsByDate` — `GET /{format}/PlayerGameStatsByDate/{date}`: Player Game Stats by Date
- `PlayerGameStatsByPlayer` — `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}`: Player Game Stats by Player
- `PlayerGameLogsBySeason` — `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}`: Player Game Logs By Season
- `PlayerSeasonAwayStats` — `GET /{format}/PlayerSeasonAwayStats/{season}`: Player Season Away Stats
- `PlayerSeasonHomeStats` — `GET /{format}/PlayerSeasonHomeStats/{season}`: Player Season Home Stats
- `PlayerSeasonSplitStats` — `GET /{format}/PlayerSeasonSplitStats/{season}/{split}`: Player Season Split Stats
- `PlayerSeasonStats` — `GET /{format}/PlayerSeasonStats/{season}`: Player Season Stats
- `PlayerSeasonStatsByPlayer` — `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}`: Player Season Stats By Player
- `PlayerSeasonStatsByTeam` — `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}`: Player Season Stats by Team
- `PlayerSeasonStatsSplitByTeam` — `GET /{format}/PlayerSeasonStatsSplitByTeam/{season}`: Player Season Stats Split By Team
- `PlayerDetailsByActive` — `GET /{format}/Players`: Player Details by Active
- `PlayersByTeam` — `GET /{format}/Players/{team}`: Players by Team
- `Stadiums` — `GET /{format}/Stadiums`: Stadiums
- `Standings` — `GET /{format}/Standings/{season}`: Standings
- `TeamGameStatsByDate` — `GET /{format}/TeamGameStatsByDate/{date}`: Team Game Stats by Date
- `TeamGameLogsBySeason` — `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}`: Team Game Logs By Season
- `TeamHittingVsStartingPitcher` — `GET /{format}/TeamHittersVsPitcher/{gameid}/{team}`: Team Hitting vs. Starting Pitcher
- `TeamSeasonStats` — `GET /{format}/TeamSeasonStats/{season}`: Team Season Stats
- `TeamsActive` — `GET /{format}/teams`: Teams (Active)

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-mlb-v3-stats-1.0-openapi/`.
