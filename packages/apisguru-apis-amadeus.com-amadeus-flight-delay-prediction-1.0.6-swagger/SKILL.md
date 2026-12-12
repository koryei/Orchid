---
name: apisguru-apis-amadeus-com-amadeus-flight-delay-prediction-1641e
description: Call the Flight Delay Prediction API (version 1.0.6, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-flight-delay-prediction-1.0.6-swagger. Use when a task mentions Flight Delay Prediction or operations such as getFlightDelayPrediction.
---

# Flight Delay Prediction

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flight Delay Prediction API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-flight-delay-prediction-1.0.6-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-flight-delay-prediction-1.0.6-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `getFlightDelayPrediction` — `GET /travel/predictions/flight-delay`: Return the delay segment where the flight is likely to lay.

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-flight-delay-prediction-1.0.6-swagger/`.
