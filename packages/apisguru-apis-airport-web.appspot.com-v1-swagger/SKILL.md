---
name: apisguru-apis-airport-web-appspot-com-v1-swagger
description: Call the airportsapi API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-airport-web.appspot.com-v1-swagger. Use when a task mentions airportsapi or operations such as AirportApigetAirport.
---

# airportsapi

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the airportsapi API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-airport-web.appspot.com-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-airport-web.appspot.com-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://airport-web.appspot.com/ah/api`.
4. Authentication: OAuth 2.0 (`googleidtoken`).

## Operations (1)

- `AirportApigetAirport` — `GET /airportsapi/v1/airports/{icao_code}`

## Verify

Run `bun test` inside `packages/apisguru-apis-airport-web.appspot.com-v1-swagger/`.
