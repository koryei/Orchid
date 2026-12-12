---
name: apisguru-apis-sportsdata-io-nba-v3-rotoballer-premium-news-f54fa
description: Call the NBA v3 RotoBaller Premium News API (version 1.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nba-v3-rotoballer-premium-news-1.0-openapi. Use when a task mentions NBA v3 RotoBaller Premium News or operations such as PremiumNews, PremiumNewsByDate, PremiumNewsByPlayer.
---

# NBA v3 RotoBaller Premium News

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NBA v3 RotoBaller Premium News API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nba-v3-rotoballer-premium-news-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nba-v3-rotoballer-premium-news-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nba/news-rotoballer`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (3)

- `PremiumNews` — `GET /{format}/RotoBallerPremiumNews`: Premium News
- `PremiumNewsByDate` — `GET /{format}/RotoBallerPremiumNewsByDate/{date}`: Premium News by Date
- `PremiumNewsByPlayer` — `GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}`: Premium News by Player

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nba-v3-rotoballer-premium-news-1.0-openapi/`.
