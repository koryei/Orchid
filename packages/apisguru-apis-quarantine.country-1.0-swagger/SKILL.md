---
name: apisguru-apis-quarantine-country-1-0-swagger
description: Call the Coronavirus API API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-quarantine.country-1.0-swagger. Use when a task mentions Coronavirus API or operations such as GET /spots/day, GET /spots/month, GET /spots/week.
---

# Coronavirus API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Coronavirus API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-quarantine.country-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-quarantine.country-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.quarantine.country/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `GET /spots/day`: Resolve change chart by day
- `GET /spots/month`: Resolve change chart for week
- `GET /spots/week`: Resolve change chart for week
- `GET /spots/year`: Resolve change chart for week
- `GET /summary/latest`: Get latest coronavirus situation report
- `GET /summary/region`: Resolve report for region

## Verify

Run `bun test` inside `packages/apisguru-apis-quarantine.country-1.0-swagger/`.
