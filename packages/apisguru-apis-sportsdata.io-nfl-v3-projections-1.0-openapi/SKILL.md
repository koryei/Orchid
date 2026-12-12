---
name: apisguru-apis-sportsdata-io-nfl-v3-projections-1-0-openapi
description: Call the NFL v3 Projections API (version 1.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nfl-v3-projections-1.0-openapi. Use when a task mentions NFL v3 Projections or operations such as DfsSlateOwnershipProjectionsBySlateid, DfsSlatesByDate, DfsSlatesByWeek.
---

# NFL v3 Projections

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NFL v3 Projections API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nfl-v3-projections-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nfl-v3-projections-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nfl/projections`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (16)

- `DfsSlateOwnershipProjectionsBySlateid` — `GET /{format}/DfsSlateOwnershipProjectionsBySlateID/{slateId}`: DFS Slate Ownership Projections by SlateID
- `DfsSlatesByDate` — `GET /{format}/DfsSlatesByDate/{date}`: DFS Slates by Date
- `DfsSlatesByWeek` — `GET /{format}/DfsSlatesByWeek/{season}/{week}`: DFS Slates by Week
- `ProjectedFantasyDefenseGameStatsWDfsSalaries` — `GET /{format}/FantasyDefenseProjectionsByGame/{season}/{week}`: Projected Fantasy Defense Game Stats (w/ DFS Salaries)
- `ProjectedFantasyDefenseSeasonStatsWAdp` — `GET /{format}/FantasyDefenseProjectionsBySeason/{season}`: Projected Fantasy Defense Season Stats (w/ ADP)
- `IdpProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries` — `GET /{format}/IdpPlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}`: IDP Projected Player Game Stats by Player (w/ Injuries, Lineups, DFS Salaries)
- `IdpProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries` — `GET /{format}/IdpPlayerGameProjectionStatsByTeam/{season}/{week}/{team}`: IDP Projected Player Game Stats by Team (w/ Injuries, Lineups, DFS Salaries)
- `IdpProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries` — `GET /{format}/IdpPlayerGameProjectionStatsByWeek/{season}/{week}`: IDP Projected Player Game Stats by Week (w/ Injuries, Lineups, DFS Salaries)
- `InjuredPlayers` — `GET /{format}/InjuredPlayers`: Injured Players
- `ProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}`: Projected Player Game Stats by Player (w/ Injuries, Lineups, DFS Salaries)
- `ProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByTeam/{season}/{week}/{team}`: Projected Player Game Stats by Team (w/ Injuries, Lineups, DFS Salaries)
- `ProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByWeek/{season}/{week}`: Projected Player Game Stats by Week (w/ Injuries, Lineups, DFS Salaries)
- `ProjectedPlayerSeasonStatsWAdp` — `GET /{format}/PlayerSeasonProjectionStats/{season}`: Projected Player Season Stats (w/ ADP)
- `ProjectedPlayerSeasonStatsByPlayerWAdp` — `GET /{format}/PlayerSeasonProjectionStatsByPlayerID/{season}/{playerid}`: Projected Player Season Stats by Player (w/ ADP)
- `ProjectedPlayerSeasonStatsByTeamWAdp` — `GET /{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}`: Projected Player Season Stats by Team (w/ ADP)
- `UpcomingDfsSlateOwnershipProjections` — `GET /{format}/UpcomingDfsSlateOwnershipProjections`: Upcoming DFS Slate Ownership Projections

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nfl-v3-projections-1.0-openapi/`.
