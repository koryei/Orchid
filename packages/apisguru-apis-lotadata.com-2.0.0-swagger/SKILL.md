---
name: apisguru-apis-lotadata-com-2-0-0-swagger
description: Call the LotaData API (version 2.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lotadata.com-2.0.0-swagger. Use when a task mentions LotaData or operations such as GET /events, GET /events/{id}, GET /places.
---

# LotaData

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LotaData API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lotadata.com-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-lotadata.com-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api2.lotadata.com/v2`.
4. Authentication: API key (`apikey`).

## Operations (4)

- `GET /events`: Find event occurrences in the area. Returns results at specific place and time, event groups are…
- `GET /events/{id}`: Get Specific event details.
- `GET /places`: Venues, landmarks, regions, these are all places to search.
- `GET /places/{id}`: Get specific place details

## Verify

Run `bun test` inside `packages/apisguru-apis-lotadata.com-2.0.0-swagger/`.
