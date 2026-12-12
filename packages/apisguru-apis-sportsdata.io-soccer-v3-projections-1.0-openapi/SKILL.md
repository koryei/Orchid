---
name: apisguru-apis-sportsdata-io-soccer-v3-projections-1-0-openapi
description: Call the Soccer v3 Projections API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-soccer-v3-projections-1.0-openapi. Use when a task mentions Soccer v3 Projections or operations such as DfsSlatesByDate, InjuredPlayersByCompetition, ProjectedPlayerGameStatsByCompetitionWDfsSalaries.
---

# Soccer v3 Projections

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Soccer v3 Projections API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-soccer-v3-projections-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-soccer-v3-projections-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/soccer/projections`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (6)

- `DfsSlatesByDate` — `GET /{format}/DfsSlatesByDate/{date}`: Dfs Slates By Date
- `InjuredPlayersByCompetition` — `GET /{format}/InjuredPlayers/{competition}`: Injured Players By Competition
- `ProjectedPlayerGameStatsByCompetitionWDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByCompetition/{competition}/{date}`: Projected Player Game Stats by Competition (w/ DFS Salaries)
- `ProjectedPlayerGameStatsByDateWDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByDate/{date}`: Projected Player Game Stats by Date (w/ DFS Salaries)
- `ProjectedPlayerGameStatsByPlayerWDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}`: Projected Player Game Stats by Player (w/ DFS Salaries)
- `UpcomingDfsSlatesByCompetition` — `GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}`: Upcoming Dfs Slates By Competition

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-soccer-v3-projections-1.0-openapi/`.
