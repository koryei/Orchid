---
name: apisguru-apis-amadeus-com-amadeus-flight-price-analysis-1-a831c
description: Call the Flight Price Analysis API API (version 1.0.1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-flight-price-analysis-1.0.1-openapi. Use when a task mentions Flight Price Analysis API or operations such as get-itinerary-price-metrics.
---

# Flight Price Analysis API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flight Price Analysis API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-flight-price-analysis-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-flight-price-analysis-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `get-itinerary-price-metrics` — `GET /analytics/itinerary-price-metrics`: GET itinerary price metric

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-flight-price-analysis-1.0.1-openapi/`.
