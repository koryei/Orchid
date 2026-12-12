---
name: apisguru-apis-nba-com-version-swagger
description: Call the NBA Stats API API (version version, 91 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nba.com-version-swagger. Use when a task mentions NBA Stats API or operations such as GET /allstarballotpredictor, GET /boxscore, GET /boxscoreadvanced.
---

# NBA Stats API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NBA Stats API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nba.com-version-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nba.com-version-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//stats.nba.com/stats`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 91 shown)

- `GET /allstarballotpredictor`
- `GET /boxscore`
- `GET /boxscoreadvanced`
- `GET /boxscoreadvancedv2`
- `GET /boxscorefourfactors`
- `GET /boxscorefourfactorsv2`
- `GET /boxscoremisc`
- `GET /boxscoremiscv2`
- `GET /boxscoreplayertrackv2`
- `GET /boxscorescoring`
- `GET /boxscorescoringv2`
- `GET /boxscoresummaryv2`
- `GET /boxscoretraditionalv2`
- `GET /boxscoreusage`
- `GET /boxscoreusagev2`
- `GET /commonTeamYears`
- `GET /commonallplayers`
- `GET /commonplayerinfo`
- `GET /commonplayoffseries`
- `GET /commonteamroster`
- `GET /draftcombinedrillresults`
- `GET /draftcombinenonstationaryshooting`
- `GET /draftcombineplayeranthro`
- `GET /draftcombinespotshooting`
- `GET /draftcombinestats`

## Verify

Run `bun test` inside `packages/apisguru-apis-nba.com-version-swagger/`.
