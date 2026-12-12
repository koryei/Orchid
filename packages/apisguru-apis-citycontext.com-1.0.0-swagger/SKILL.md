---
name: apisguru-apis-citycontext-com-1-0-0-swagger
description: Call the City Context API (version 1.0.0, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-citycontext.com-1.0.0-swagger. Use when a task mentions City Context or operations such as byPoint, byPostcode, usage.
---

# City Context

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the City Context API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-citycontext.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-citycontext.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.citycontext.com/v1`.
4. Authentication: API key (`userkey`).

## Operations (3)

- `byPoint` — `GET /@{lat},{lon}`: Query by coordinates (SRID 4326 - decimal degrees)
- `byPostcode` — `GET /postcodes/{postcode}`: Query by postcode
- `usage` — `GET /usage`: Get usage in current month

## Verify

Run `bun test` inside `packages/apisguru-apis-citycontext.com-1.0.0-swagger/`.
