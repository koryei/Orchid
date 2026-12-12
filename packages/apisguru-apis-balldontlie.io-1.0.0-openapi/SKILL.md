---
name: apisguru-apis-balldontlie-io-1-0-0-openapi
description: Call the balldontlie API (version 1.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-balldontlie.io-1.0.0-openapi. Use when a task mentions balldontlie or operations such as allGamesExampleParameters, specificGame, allPlayersSearch.
---

# balldontlie

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the balldontlie API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-balldontlie.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-balldontlie.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://balldontlie.io`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `allGamesExampleParameters` — `GET /api/v1/games`: all games (example parameters)
- `specificGame` — `GET /api/v1/games/32881`: specific game
- `allPlayersSearch` — `GET /api/v1/players`: all players (search)
- `specificPlayer` — `GET /api/v1/players/237`: specific player
- `allStatsExampleParameters` — `GET /api/v1/stats`: all stats (example parameters)
- `allTeams` — `GET /api/v1/teams`: all teams
- `specificTeam` — `GET /api/v1/teams/1`: specific team

## Verify

Run `bun test` inside `packages/apisguru-apis-balldontlie.io-1.0.0-openapi/`.
