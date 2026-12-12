---
name: apisguru-apis-amadeus-com-amadeus-flight-busiest-traveling-8bf8b
description: Call the Flight Busiest Traveling Period API (version 1.0.2, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-flight-busiest-traveling-period-1.0.2-swagger. Use when a task mentions Flight Busiest Traveling Period or operations such as getAirTraffic.
---

# Flight Busiest Traveling Period

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flight Busiest Traveling Period API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-flight-busiest-traveling-period-1.0.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-flight-busiest-traveling-period-1.0.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getAirTraffic` — `GET /travel/analytics/air-traffic/busiest-period`: Returns a list of air traffic reports.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-flight-busiest-traveling-period-1.0.2-swagger/`.
