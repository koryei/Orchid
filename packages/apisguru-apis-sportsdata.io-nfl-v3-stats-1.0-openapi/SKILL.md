---
name: apisguru-apis-sportsdata-io-nfl-v3-stats-1-0-openapi
description: Call the NFL v3 Stats API (version 1.0, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nfl-v3-stats-1.0-openapi. Use when a task mentions NFL v3 Stats or operations such as LegacyBoxScoresActive, TeamsAll, AreGamesInProgress.
---

# NFL v3 Stats

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NFL v3 Stats API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nfl-v3-stats-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nfl-v3-stats-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nfl/stats`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (25 of 76 shown)

- `LegacyBoxScoresActive` — `GET /{format}/ActiveBoxScores`: Legacy Box Scores Active
- `TeamsAll` — `GET /{format}/AllTeams`: Teams (All)
- `AreGamesInProgress` — `GET /{format}/AreAnyGamesInProgress`: Are Games In Progress
- `LegacyBoxScore` — `GET /{format}/BoxScore/{season}/{week}/{hometeam}`: Legacy Box Score
- `BoxScoreByScoreidV` — `GET /{format}/BoxScoreByScoreIDV3/{scoreid}`: Box Score by ScoreID V3
- `BoxScoreV` — `GET /{format}/BoxScoreV3/{season}/{week}/{hometeam}`: Box Score V3
- `LegacyBoxScores` — `GET /{format}/BoxScores/{season}/{week}`: Legacy Box Scores
- `LegacyBoxScoresDelta` — `GET /{format}/BoxScoresDelta/{season}/{week}/{minutes}`: Legacy Box Scores Delta
- `BoxScoresDeltaV` — `GET /{format}/BoxScoresDeltaV3/{season}/{week}/{playerstoinclude}/{minutes}`: Box Scores Delta V3
- `ByeWeeks` — `GET /{format}/Byes/{season}`: Bye Weeks
- `SeasonCurrent` — `GET /{format}/CurrentSeason`: Season Current
- `WeekCurrent` — `GET /{format}/CurrentWeek`: Week Current
- `DailyFantasyPlayers` — `GET /{format}/DailyFantasyPlayers/{date}`: Daily Fantasy Players
- `DailyFantasyScoring` — `GET /{format}/DailyFantasyPoints/{date}`: Daily Fantasy Scoring
- `DfsSlatesByDate` — `GET /{format}/DfsSlatesByDate/{date}`: DFS Slates by Date
- `DfsSlatesByWeek` — `GET /{format}/DfsSlatesByWeek/{season}/{week}`: DFS Slates by Week
- `FantasyDefenseGameStats` — `GET /{format}/FantasyDefenseByGame/{season}/{week}`: Fantasy Defense Game Stats
- `FantasyDefenseGameStatsByTeam` — `GET /{format}/FantasyDefenseByGameByTeam/{season}/{week}/{team}`: Fantasy Defense Game Stats by Team
- `FantasyDefenseSeasonStats` — `GET /{format}/FantasyDefenseBySeason/{season}`: Fantasy Defense Season Stats
- `FantasyDefenseSeasonStatsByTeam` — `GET /{format}/FantasyDefenseBySeasonByTeam/{season}/{team}`: Fantasy Defense Season Stats by Team
- `FantasyPlayersWithAdp` — `GET /{format}/FantasyPlayers`: Fantasy Players with ADP
- `IdpFantasyPlayersWithAdp` — `GET /{format}/FantasyPlayersIDP`: IDP Fantasy Players with ADP
- `LegacyBoxScoresFinal` — `GET /{format}/FinalBoxScores`: Legacy Box Scores Final
- `PlayerDetailsByFreeAgents` — `GET /{format}/FreeAgents`: Player Details by Free Agents
- `LeagueLeadersByWeek` — `GET /{format}/GameLeagueLeaders/{season}/{week}/{position}/{column}`: League Leaders by Week

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nfl-v3-stats-1.0-openapi/`.
