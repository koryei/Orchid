---
name: apisguru-apis-haloapi-com-stats-1-0-swagger
description: Call the Stats API (version 1.0, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-haloapi.com-stats-1.0-swagger. Use when a task mentions Stats or operations such as Halo-5-Match-Result-Arena, Halo-5-Match-Result-Campaign, Halo-5-Company.
---

# Stats

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Stats API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-haloapi.com-stats-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-haloapi.com-stats-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.haloapi.com/stats`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (25 of 28 shown)

- `Halo-5-Match-Result-Arena` — `GET /h5/arena/matches/{matchId}`: Halo 5 - Match Result - Arena
- `Halo-5-Match-Result-Campaign` — `GET /h5/campaign/matches/{matchId}`: Halo 5 - Match Result - Campaign
- `Halo-5-Company` — `GET /h5/companies/{companyId}`: Halo 5 - Company
- `Halo-5-Company-Commendations` — `GET /h5/companies/{companyId}/commendations`: Halo 5 - Company Commendations
- `Halo-5-Match-Result-Custom` — `GET /h5/custom/matches/{matchId}`: Halo 5 - Match Result - Custom
- `Halo-5-Match-Result-Custom-Local` — `GET /h5/customlocal/matches/{matchId}`: Halo 5 - Match Result - Custom Local
- `Halo-5-Match-Events` — `GET /h5/matches/{matchId}/events`: Halo 5 - Match Events
- `Halo-5-Leaderboard-Player-CSR` — `GET /h5/player-leaderboards/csr/{seasonId}/{playlistId}`: Halo 5 - Leaderboard - Player CSR
- `Halo-5-Player-Commendations` — `GET /h5/players/{player}/commendations`: Halo 5 - Player Commendations
- `Halo-5-Player-Match-History` — `GET /h5/players/{player}/matches`: Halo 5 - Player Match History
- `Halo-5-Player-Service-Records-Arena` — `GET /h5/servicerecords/arena`: Halo 5 - Player Service Records - Arena
- `Halo-5-Player-Service-Records-Campaign` — `GET /h5/servicerecords/campaign`: Halo 5 - Player Service Records - Campaign
- `Halo-5-Player-Service-Records-Custom` — `GET /h5/servicerecords/custom`: Halo 5 - Player Service Records - Custom
- `Halo-5-Player-Service-Records-Custom-Local` — `GET /h5/servicerecords/customlocal`: Halo 5 - Player Service Records - Custom Local
- `Halo-5-Player-Service-Records-Warzone` — `GET /h5/servicerecords/warzone`: Halo 5 - Player Service Records - Warzone
- `Halo-5-Match-Result-Warzone` — `GET /h5/warzone/matches/{matchId}`: Halo 5 - Match Result - Warzone
- `Halo-5-PC-Match-Result-Custom` — `GET /h5pc/custom/matches/{matchId}`: Halo 5 PC - Match Result - Custom
- `Halo-5-PC-Player-Match-History` — `GET /h5pc/players/{player}/matches`: Halo 5 PC - Player Match History
- `Halo-5-PC-Player-Service-Records-Custom` — `GET /h5pc/servicerecords/custom`: Halo 5 PC - Player Service Records - Custom
- `Halo-Wars-2-Match-Result` — `GET /hw2/matches/{matchId}`: Halo Wars 2 - Match Result
- `Halo-Wars-2-Match-Events` — `GET /hw2/matches/{matchId}/events`: Halo Wars 2 - Match Events
- `Halo-Wars-2-Leaderboard-Player-CSR` — `GET /hw2/player-leaderboards/csr/{seasonId}/{playlistId}`: Halo Wars 2 - Leaderboard - Player CSR
- `Halo-Wars-2-Player-Campaign-Progress` — `GET /hw2/players/{player}/campaign-progress`: Halo Wars 2 - Player Campaign Progress
- `Halo-Wars-2-Player-Match-History` — `GET /hw2/players/{player}/matches`: Halo Wars 2 - Player Match History
- `Halo-Wars-2-Player-Stats-Summary` — `GET /hw2/players/{player}/stats`: Halo Wars 2 - Player Stats Summary

## Verify

Run `bun test` inside `packages/apisguru-apis-haloapi.com-stats-1.0-swagger/`.
