---
name: apisguru-apis-sportsdata-io-soccer-v3-scores-1-0-openapi
description: Call the Soccer v3 Scores API (version 1.0, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-soccer-v3-scores-1.0-openapi. Use when a task mentions Soccer v3 Scores or operations such as MembershipsActive, AreasCountries, CanceledMemberships.
---

# Soccer v3 Scores

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Soccer v3 Scores API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-soccer-v3-scores-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-soccer-v3-scores-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/soccer/scores`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (24)

- `MembershipsActive` — `GET /{format}/ActiveMemberships`: Memberships (Active)
- `AreasCountries` — `GET /{format}/Areas`: Areas (Countries)
- `CanceledMemberships` — `GET /{format}/CanceledMemberships`: Canceled Memberships
- `CompetitionFixturesLeagueDetails` — `GET /{format}/CompetitionDetails/{competition}`: Competition Fixtures (League Details)
- `CompetitionHierarchyLeagueHierarchy` — `GET /{format}/CompetitionHierarchy`: Competition Hierarchy (League Hierarchy)
- `CompetitionsLeagues` — `GET /{format}/Competitions`: Competitions (Leagues)
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `MembershipsHistorical` — `GET /{format}/HistoricalMemberships`: Memberships (Historical)
- `MembershipsByCompetitionHistorical` — `GET /{format}/HistoricalMembershipsByCompetition/{competition}`: Memberships by Competition (Historical)
- `MembershipsByTeamHistorical` — `GET /{format}/HistoricalMembershipsByTeam/{teamid}`: Memberships by Team (Historical)
- `MembershipsByCompetitionActive` — `GET /{format}/MembershipsByCompetition/{competition}`: Memberships by Competition (Active)
- `MembershipsByTeamActive` — `GET /{format}/MembershipsByTeam/{teamid}`: Memberships by Team (Active)
- `Player` — `GET /{format}/Player/{playerid}`: Player
- `Players` — `GET /{format}/Players`: Players
- `PlayersByTeam` — `GET /{format}/PlayersByTeam/{teamid}`: Players by Team
- `MembershipsRecentlyChanged` — `GET /{format}/RecentlyChangedMemberships/{days}`: Memberships (Recently Changed)
- `Schedule` — `GET /{format}/Schedule/{roundid}`: Schedule
- `SeasonTeams` — `GET /{format}/SeasonTeams/{seasonid}`: Season Teams
- `Standings` — `GET /{format}/Standings/{roundid}`: Standings
- `TeamGameStatsByDate` — `GET /{format}/TeamGameStatsByDate/{date}`: Team Game Stats by Date
- `TeamSeasonStats` — `GET /{format}/TeamSeasonStats/{roundid}`: Team Season Stats
- `Teams` — `GET /{format}/Teams`: Teams
- `UpcomingScheduleByPlayer` — `GET /{format}/UpcomingScheduleByPlayer/{playerid}`: Upcoming Schedule By Player
- `Venues` — `GET /{format}/Venues`: Venues

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-soccer-v3-scores-1.0-openapi/`.
