---
name: apisguru-apis-amadeus-com-amadeus-airport-city-search-1-2-8ba18
description: Call the Airport & City Search API (version 1.2.3, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-airport---city-search-1.2.3-swagger. Use when a task mentions Airport & City Search or operations such as getAirportCitySearch, getAirportCity.
---

# Airport & City Search

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Airport & City Search API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-airport---city-search-1.2.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-airport---city-search-1.2.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getAirportCitySearch` — `GET /reference-data/locations`: Returns a list of airports and cities matching a given keyword.
- `getAirportCity` — `GET /reference-data/locations/{locationId}`: Returns a specific airports or cities based on its id.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-airport---city-search-1.2.3-swagger/`.
