---
name: apisguru-apis-amadeus-com-amadeus-points-of-interest-1-1-1-dc306
description: Call the Points of Interest API (version 1.1.1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-points-of-interest-1.1.1-swagger. Use when a task mentions Points of Interest or operations such as getPointsOfInterest, getPointsOfInterestBySquare, getPointOfInterest.
---

# Points of Interest

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Points of Interest API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-points-of-interest-1.1.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-points-of-interest-1.1.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `getPointsOfInterest` — `GET /reference-data/locations/pois`: Returns points of interest for a given location and radius.
- `getPointsOfInterestBySquare` — `GET /reference-data/locations/pois/by-square`: Returns points of interest for a given area
- `getPointOfInterest` — `GET /reference-data/locations/pois/{poisId}`: Retieve one point of interest by its Id.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-points-of-interest-1.1.1-swagger/`.
