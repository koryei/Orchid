---
name: apisguru-apis-amadeus-com-amadeus-location-score-1-0-2-openapi
description: Call the Location Score API (version 1.0.2, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-location-score-1.0.2-openapi. Use when a task mentions Location Score or operations such as get-category-rated-areas.
---

# Location Score

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Location Score API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-location-score-1.0.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-location-score-1.0.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (1)

- `get-category-rated-areas` — `GET /location/analytics/category-rated-areas`: GET category rated areas

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-location-score-1.0.2-openapi/`.
