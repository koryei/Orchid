---
name: apisguru-apis-amadeus-com-amadeus-on-demand-flight-status-a0066
description: Call the On-Demand Flight Status API (version 2.0.2, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-on-demand-flight-status-2.0.2-swagger. Use when a task mentions On-Demand Flight Status or operations such as getFlightsStatus.
---

# On-Demand Flight Status

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the On-Demand Flight Status API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-on-demand-flight-status-2.0.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-on-demand-flight-status-2.0.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getFlightsStatus` — `GET /schedule/flights`: Retrieves a unique flight by search criteria.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-on-demand-flight-status-2.0.2-swagger/`.
