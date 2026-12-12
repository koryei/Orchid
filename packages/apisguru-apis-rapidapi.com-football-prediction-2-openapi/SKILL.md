---
name: apisguru-apis-rapidapi-com-football-prediction-2-openapi
description: Call the Football Prediction API API (version 2, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rapidapi.com-football-prediction-2-openapi. Use when a task mentions Football Prediction API or operations such as GET /api/v2/list-federations, GET /api/v2/list-markets, GET /api/v2/performance-stats.
---

# Football Prediction API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Football Prediction API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rapidapi.com-football-prediction-2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rapidapi.com-football-prediction-2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://football-prediction-api.p.rapidapi.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `GET /api/v2/list-federations`: Returns an array of all the available federations.
- `GET /api/v2/list-markets`: Returns an array of all the supported prediction markets
- `GET /api/v2/performance-stats`: Returns predictions accuracy in the last 1, 7, 14, 30 days.
- `GET /api/v2/predictions`: This endpoint returns by default the next non-expired football predictions.
- `GET /api/v2/predictions/{id}`: Returns all predictions available for a match id.

## Verify

Run `bun test` inside `packages/apisguru-apis-rapidapi.com-football-prediction-2-openapi/`.
