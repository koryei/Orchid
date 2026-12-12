---
name: apisguru-apis-googleapis-com-travelimpactmodel-v1-openapi
description: Call the Travel Impact Model API API (version v1, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-travelimpactmodel-v1-openapi. Use when a task mentions Travel Impact Model API or operations such as travelimpactmodel.flights.computeFlightEmissions.
---

# Travel Impact Model API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Travel Impact Model API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-travelimpactmodel-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-travelimpactmodel-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://travelimpactmodel.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `travelimpactmodel.flights.computeFlightEmissions` — `POST /v1/flights:computeFlightEmissions`: Stateless method to retrieve emission estimates.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-travelimpactmodel-v1-openapi/`.
