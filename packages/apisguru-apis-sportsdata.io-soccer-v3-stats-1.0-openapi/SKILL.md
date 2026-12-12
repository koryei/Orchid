---
name: apisguru-apis-sportsdata-io-soccer-v3-stats-1-0-openapi
description: Call the Soccer v3 Stats API (version 1.0, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-soccer-v3-stats-1.0-openapi. Use when a task mentions Soccer v3 Stats or operations such as MembershipsActive, AreasCountries, BoxScore.
---

# Soccer v3 Stats

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Soccer v3 Stats API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-soccer-v3-stats-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-soccer-v3-stats-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/soccer/stats`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (25 of 35 shown)

- `MembershipsActive` — `GET /{format}/ActiveMemberships`: Memberships (Active)
- `AreasCountries` — `GET /{format}/Areas`: Areas (Countries)
- `BoxScore` — `GET /{format}/BoxScore/{gameid}`: Box Score
- `BoxScoresByDate` — `GET /{format}/BoxScores/{date}`: Box Scores by Date
- `BoxScoresByDateByCompetition` — `GET /{format}/BoxScoresByCompetition/{competition}/{date}`: Box Scores by Date by Competition
- `BoxScoresByDateDelta` — `GET /{format}/BoxScoresDelta/{date}/{minutes}`: Box Scores by Date Delta
- `BoxScoresDeltaByDateByCompetition` — `GET /{format}/BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}`: Box Scores Delta by Date by Competition
- `CompetitionFixturesLeagueDetails` — `GET /{format}/CompetitionDetails/{competition}`: Competition Fixtures (League Details)
- `CompetitionHierarchyLeagueHierarchy` — `GET /{format}/CompetitionHierarchy`: Competition Hierarchy (League Hierarchy)
- `CompetitionsLeagues` — `GET /{format}/Competitions`: Competitions (Leagues)
- `DfsSlatesByDate` — `GET /{format}/DfsSlatesByDate/{date}`: Dfs Slates By Date
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `MembershipsHistorical` — `GET /{format}/HistoricalMemberships`: Memberships (Historical)
- `MembershipsByCompetitionHistorical` — `GET /{format}/HistoricalMembershipsByCompetition/{competition}`: Memberships by Competition (Historical)
- `MembershipsByTeamHistorical` — `GET /{format}/HistoricalMembershipsByTeam/{teamid}`: Memberships by Team (Historical)
- `MembershipsByCompetitionActive` — `GET /{format}/MembershipsByCompetition/{competition}`: Memberships by Competition (Active)
- `MembershipsByTeamActive` — `GET /{format}/MembershipsByTeam/{teamid}`: Memberships by Team (Active)
- `Player` — `GET /{format}/Player/{playerid}`: Player
- `PlayerGameStatsByDate` — `GET /{format}/PlayerGameStatsByDate/{date}`: Player Game Stats by Date
- `PlayerGameStatsByPlayer` — `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}`: Player Game Stats by Player
- `PlayerSeasonStats` — `GET /{format}/PlayerSeasonStats/{roundid}`: Player Season Stats
- `PlayerSeasonStatsByPlayer` — `GET /{format}/PlayerSeasonStatsByPlayer/{roundid}/{playerid}`: Player Season Stats by Player
- `PlayerSeasonStatsByTeam` — `GET /{format}/PlayerSeasonStatsByTeam/{roundid}/{team}`: Player Season Stats by Team
- `Players` — `GET /{format}/Players`: Players
- `PlayersByTeam` — `GET /{format}/PlayersByTeam/{teamid}`: Players by Team

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-soccer-v3-stats-1.0-openapi/`.
