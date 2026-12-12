---
name: apisguru-apis-amadeus-com-amadeus-hotel-ratings-1-0-2-swagger
description: Call the Hotel Ratings API (version 1.0.2, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-hotel-ratings-1.0.2-swagger. Use when a task mentions Hotel Ratings or operations such as getSentimentsByHotelIds.
---

# Hotel Ratings

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Hotel Ratings API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-hotel-ratings-1.0.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-hotel-ratings-1.0.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getSentimentsByHotelIds` — `GET /e-reputation/hotel-sentiments`: Get sentiments by Amadeus Hotel Ids

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-hotel-ratings-1.0.2-swagger/`.
