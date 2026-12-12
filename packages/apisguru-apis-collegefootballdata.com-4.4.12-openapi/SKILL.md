---
name: apisguru-apis-collegefootballdata-com-4-4-12-openapi
description: Call the College Football Data API API (version 4.4.12, 51 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-collegefootballdata.com-4.4.12-openapi. Use when a task mentions College Football Data API or operations such as getCalendar, getCoaches, getConferences.
---

# College Football Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the College Football Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-collegefootballdata.com-4.4.12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-collegefootballdata.com-4.4.12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.collegefootballdata.com`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (25 of 51 shown)

- `getCalendar` — `GET /calendar`: Season calendar
- `getCoaches` — `GET /coaches`: Coaching records and history
- `getConferences` — `GET /conferences`: Conferences
- `getDraftPicks` — `GET /draft/picks`: List of NFL Draft picks
- `getNFLPositions` — `GET /draft/positions`: List of NFL positions
- `getNFLTeams` — `GET /draft/teams`: List of NFL teams
- `getDrives` — `GET /drives`: Drive data and results
- `getAdvancedBoxScore` — `GET /game/box/advanced`: Advanced box scores
- `getGames` — `GET /games`: Games and results
- `getGameMedia` — `GET /games/media`: Game media information and schedules
- `getPlayerGameStats` — `GET /games/players`: Player game stats
- `getTeamGameStats` — `GET /games/teams`: Team game stats
- `getGameWeather` — `GET /games/weather`: Game weather information (Patreon only)
- `getLines` — `GET /lines`: Betting lines
- `getLivePlays` — `GET /live/plays`: Live metrics and PBP (Patreon only)
- `getWinProbabilityData` — `GET /metrics/wp`: Win probability chart data
- `getPregameWinProbabilities` — `GET /metrics/wp/pregame`: Pregame win probability data
- `getPlayStatTypes` — `GET /play/stat/types`: Types of player play stats
- `getPlayStats` — `GET /play/stats`: Play stats by play
- `getPlayTypes` — `GET /play/types`: Play types
- `getTransferPortal` — `GET /player/portal`: Transfer portal by season
- `getReturningProduction` — `GET /player/returning`: Team returning production metrics
- `playerSearch` — `GET /player/search`: Search for player information
- `getPlayerUsage` — `GET /player/usage`: Player usage metrics broken down by season
- `getPlays` — `GET /plays`: Play by play data

## Verify

Run `bun test` inside `packages/apisguru-apis-collegefootballdata.com-4.4.12-openapi/`.
