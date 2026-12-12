---
name: apisguru-apis-sportsdata-io-nba-v3-scores-1-0-openapi
description: Call the NBA v3 Scores API (version 1.0, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi. Use when a task mentions NBA v3 Scores or operations such as TeamsAll, AreGamesInProgress, CurrentSeason.
---

# NBA v3 Scores

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the NBA v3 Scores API and want a typed,
dependency-free client or ready-made MCP tools instead of writing HTTP calls by
hand.

## Trigger phrases

Reach for this package when a request sounds like one of these, and pick the
tool named beside it:

- "Which NBA teams are there?" or "list the active teams" → `teams_all` or `teams_active`.
- "Is a game on right now?" → `are_games_in_progress`.
- "What season is it?" → `current_season`.
- "Show me the depth chart for a team" → `depth_charts`.
- "Who are the current free agents?" → `free_agents`.
- "Give me the schedule for the 2019 season" → `schedules`.
- "Which games were played on 2015-JUL-31?" → `games_by_date`.
- "What is the latest NBA news?" → `news`.
- "Any news from a certain day?" → `news_by_date`.
- "News about player 20000571" → `news_by_player`.
- "Tell me about this player" → `player_details_by_player`.
- "Who is on the active roster?" → `players_active`.
- "Who plays for the 76ers?" → `players_by_team`.
- "List the referees" → `referees`.
- "Scores for a date, short version" → `games_by_date_basic`.
- "Where do the teams play?" → `stadiums`.
- "Show the standings for a season" → `standings`.
- "Team box scores for a date" → `team_game_stats_by_date`.
- "Game log for a team season" → `team_game_logs_by_season`.
- "Team season statistics" → `team_season_stats`.

## How to use it

1. SDK: the client lives in `src/client.ts`. `SDK_ENDPOINTS` lists every
   operation with its `method`, `path` and `operationId`.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation
   with a strict Zod input schema, and `MCP_SERVER.callTool(name, input)` runs
   one by name.
3. Base URL: `https://azure-api.sportsdata.io/v3/nba/scores`.
4. Authentication: a subscription key, sent as the `Ocp-Apim-Subscription-Key`
   header (`apiKey`) or as the `key` query parameter (`apiKeyQuery`).
5. Format: `JSON` by default; `XML` is accepted per call with `format`.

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

Run `bun test` inside
`packages/apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi/`.
