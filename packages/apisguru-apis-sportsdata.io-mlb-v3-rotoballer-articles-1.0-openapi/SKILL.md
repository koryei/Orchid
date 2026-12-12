---
name: apisguru-apis-sportsdata-io-mlb-v3-rotoballer-articles-1-0-f0c12
description: Call the MLB v3 RotoBaller Articles API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-mlb-v3-rotoballer-articles-1.0-openapi. Use when a task mentions MLB v3 RotoBaller Articles or operations such as RotoballerArticles, RotoballerArticlesByDate, RotoballerArticlesByPlayer.
---

# MLB v3 RotoBaller Articles

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MLB v3 RotoBaller Articles API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-mlb-v3-rotoballer-articles-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-mlb-v3-rotoballer-articles-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/mlb/articles-rotoballer`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (3)

- `RotoballerArticles` — `GET /{format}/RotoBallerArticles`: RotoBaller Articles
- `RotoballerArticlesByDate` — `GET /{format}/RotoBallerArticlesByDate/{date}`: RotoBaller Articles By Date
- `RotoballerArticlesByPlayer` — `GET /{format}/RotoBallerArticlesByPlayerID/{playerid}`: RotoBaller Articles By Player

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-mlb-v3-rotoballer-articles-1.0-openapi/`.
