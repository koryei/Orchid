---
name: apisguru-apis-sportsdata-io-nhl-v3-projections-1-0-openapi
description: Call the NHL v3 Projections API (version 1.0, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nhl-v3-projections-1.0-openapi. Use when a task mentions NHL v3 Projections or operations such as DfsSlatesByDate, InjuredPlayers, ProjectedPlayerGameStatsByDateWInjuriesDfsSalaries.
---

# NHL v3 Projections

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NHL v3 Projections API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nhl-v3-projections-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nhl-v3-projections-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nhl/projections`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (5)

- `DfsSlatesByDate` — `GET /{format}/DfsSlatesByDate/{date}`: DFS Slates by Date
- `InjuredPlayers` — `GET /{format}/InjuredPlayers`: Injured Players
- `ProjectedPlayerGameStatsByDateWInjuriesDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByDate/{date}`: Projected Player Game Stats by Date (w/ Injuries, DFS Salaries)
- `ProjectedPlayerGameStatsByPlayerWInjuriesDfsSalaries` — `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}`: Projected Player Game Stats by Player (w/ Injuries, DFS Salaries)
- `StartingGoaltendersByDate` — `GET /{format}/StartingGoaltendersByDate/{date}`: Starting Goaltenders by Date

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nhl-v3-projections-1.0-openapi/`.
