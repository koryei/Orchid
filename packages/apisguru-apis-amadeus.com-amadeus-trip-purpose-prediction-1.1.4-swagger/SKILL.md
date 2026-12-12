---
name: apisguru-apis-amadeus-com-amadeus-trip-purpose-prediction-ebe0a
description: Call the Trip Purpose Prediction API (version 1.1.4, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-trip-purpose-prediction-1.1.4-swagger. Use when a task mentions Trip Purpose Prediction or operations such as getTripPurposePrediction.
---

# Trip Purpose Prediction

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Trip Purpose Prediction API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-trip-purpose-prediction-1.1.4-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-trip-purpose-prediction-1.1.4-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getTripPurposePrediction` — `GET /travel/predictions/trip-purpose`: Returns the forecast purpose of a trip

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-trip-purpose-prediction-1.1.4-swagger/`.
