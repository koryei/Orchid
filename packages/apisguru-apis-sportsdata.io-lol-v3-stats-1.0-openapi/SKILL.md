---
name: apisguru-apis-sportsdata-io-lol-v3-stats-1-0-openapi
description: Call the LoL v3 Stats API (version 1.0, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-lol-v3-stats-1.0-openapi. Use when a task mentions LoL v3 Stats or operations such as MembershipsActive, AreasCountries, BoxScore.
---

# LoL v3 Stats

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LoL v3 Stats API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-lol-v3-stats-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-lol-v3-stats-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/lol/stats`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (21)

- `MembershipsActive` — `GET /{format}/ActiveMemberships`: Memberships (Active)
- `AreasCountries` — `GET /{format}/Areas`: Areas (Countries)
- `BoxScore` — `GET /{format}/BoxScore/{gameid}`: Box Score
- `BoxScoresByDate` — `GET /{format}/BoxScores/{date}`: Box Scores by Date
- `Champions` — `GET /{format}/Champions`: Champions
- `CompetitionFixturesLeagueDetails` — `GET /{format}/CompetitionDetails/{competitionid}`: Competition Fixtures (League Details)
- `CompetitionsLeagues` — `GET /{format}/Competitions`: Competitions (Leagues)
- `GamesByDate` — `GET /{format}/GamesByDate/{date}`: Games by Date
- `MembershipsHistorical` — `GET /{format}/HistoricalMemberships`: Memberships (Historical)
- `MembershipsByTeamHistorical` — `GET /{format}/HistoricalMembershipsByTeam/{teamid}`: Memberships by Team (Historical)
- `Items` — `GET /{format}/Items`: Items
- `MembershipsByTeamActive` — `GET /{format}/MembershipsByTeam/{teamid}`: Memberships by Team (Active)
- `Player` — `GET /{format}/Player/{playerid}`: Player
- `Players` — `GET /{format}/Players`: Players
- `PlayersByTeam` — `GET /{format}/PlayersByTeam/{teamid}`: Players by Team
- `Schedule` — `GET /{format}/Schedule/{roundid}`: Schedule
- `SeasonTeams` — `GET /{format}/SeasonTeams/{seasonid}`: Season Teams
- `Spells` — `GET /{format}/Spells`: Spells
- `Standings` — `GET /{format}/Standings/{roundid}`: Standings
- `Teams` — `GET /{format}/Teams`: Teams
- `Venues` — `GET /{format}/Venues`: Venues

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-lol-v3-stats-1.0-openapi/`.
