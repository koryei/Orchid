---
name: apisguru-apis-stormglass-io-1-0-1-swagger
description: Call the Storm Glass Marine Weather API (version 1.0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-stormglass.io-1.0.1-swagger. Use when a task mentions Storm Glass Marine Weather or operations such as getForecast.
---

# Storm Glass Marine Weather

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Storm Glass Marine Weather API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-stormglass.io-1.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-stormglass.io-1.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.stormglass.io`.
4. Authentication: API key (`authenticationToken`).

## Operations (1)

- `getForecast` — `GET /forecast`: Get hourly forecasts by coordinates

## Verify

Run `bun test` inside `packages/apisguru-apis-stormglass.io-1.0.1-swagger/`.
