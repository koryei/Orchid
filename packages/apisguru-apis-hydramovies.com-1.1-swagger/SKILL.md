---
name: apisguru-apis-hydramovies-com-1-1-swagger
description: Call the Hydra Movies API (version 1.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hydramovies.com-1.1-swagger. Use when a task mentions Hydra Movies or operations such as CurrentMovieDataCsvGet, CurrentMovieDataCsvGet2.
---

# Hydra Movies

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Hydra Movies API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hydramovies.com-1.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hydramovies.com-1.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://hydramovies.com/api-v2/%3Fsource=http:/hydramovies.com/api-v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `CurrentMovieDataCsvGet` — `GET /current-Movie-Data.csv&imdb_id={IMDBid}`: getMovieByIMDBid
- `CurrentMovieDataCsvGet2` — `GET /current-Movie-Data.csv&movie_year={MovieYear}`: getMovieByYear

## Verify

Run `bun test` inside `packages/apisguru-apis-hydramovies.com-1.1-swagger/`.
