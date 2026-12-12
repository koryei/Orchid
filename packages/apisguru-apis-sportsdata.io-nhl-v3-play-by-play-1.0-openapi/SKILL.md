---
name: apisguru-apis-sportsdata-io-nhl-v3-play-by-play-1-0-openapi
description: Call the NHL v3 Play-by-Play API (version 1.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nhl-v3-play-by-play-1.0-openapi. Use when a task mentions NHL v3 Play-by-Play or operations such as PlayByPlay, PlayByPlayDelta.
---

# NHL v3 Play-by-Play

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NHL v3 Play-by-Play API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nhl-v3-play-by-play-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nhl-v3-play-by-play-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/v3/nhl/pbp`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (2)

- `PlayByPlay` — `GET /{format}/PlayByPlay/{gameid}`: Play By Play
- `PlayByPlayDelta` — `GET /{format}/PlayByPlayDelta/{date}/{minutes}`: Play By Play Delta

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nhl-v3-play-by-play-1.0-openapi/`.
