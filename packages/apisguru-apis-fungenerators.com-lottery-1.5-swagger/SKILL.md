---
name: apisguru-apis-fungenerators-com-lottery-1-5-swagger
description: Call the Random Lottery Number generator API API (version 1.5, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-lottery-1.5-swagger. Use when a task mentions Random Lottery Number generator API or operations such as GET /lottery/countries, GET /lottery/draw, GET /lottery/supported.
---

# Random Lottery Number generator API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Random Lottery Number generator API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-lottery-1.5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-lottery-1.5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (3)

- `GET /lottery/countries`: Get the complete list of countries supported in the number generation API.
- `GET /lottery/draw`: Generate random draw for a given lottery game.
- `GET /lottery/supported`: Get the list of supported lottery games supported in the given country.

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-lottery-1.5-swagger/`.
