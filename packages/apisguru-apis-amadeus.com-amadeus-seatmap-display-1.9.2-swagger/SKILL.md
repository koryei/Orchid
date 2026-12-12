---
name: apisguru-apis-amadeus-com-amadeus-seatmap-display-1-9-2-swagger
description: Call the Seatmap Display API (version 1.9.2, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-seatmap-display-1.9.2-swagger. Use when a task mentions Seatmap Display or operations such as getSeatmapFromOrder, getSeatmapFromFlightOffer.
---

# Seatmap Display

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Seatmap Display API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-seatmap-display-1.9.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-seatmap-display-1.9.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `getSeatmapFromOrder` — `GET /shopping/seatmaps`: Returns all the seat maps of a given order.
- `getSeatmapFromFlightOffer` — `POST /shopping/seatmaps`: Returns all the seat maps of a given flightOffer.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-seatmap-display-1.9.2-swagger/`.
