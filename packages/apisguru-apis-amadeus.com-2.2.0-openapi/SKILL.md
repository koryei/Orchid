---
name: apisguru-apis-amadeus-com-2-2-0-openapi
description: Call the Flight Offers Search API (version 2.2.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-2.2.0-openapi. Use when a task mentions Flight Offers Search or operations such as getFlightOffers, searchFlightOffers.
---

# Flight Offers Search

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flight Offers Search API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-2.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-2.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getFlightOffers` — `GET /shopping/flight-offers`: Return list of Flight Offers based on searching criteria.
- `searchFlightOffers` — `POST /shopping/flight-offers`: Return list of Flight Offers based on posted searching criteria.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-2.2.0-openapi/`.
