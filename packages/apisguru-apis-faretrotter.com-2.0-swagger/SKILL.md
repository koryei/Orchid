---
name: apisguru-apis-faretrotter-com-2-0-swagger
description: Call the Faretrotter Travel API API (version 2.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-faretrotter.com-2.0-swagger. Use when a task mentions Faretrotter Travel API or operations such as GETplaces, GETroutes.
---

# Faretrotter Travel API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Faretrotter Travel API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-faretrotter.com-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-faretrotter.com-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.faretrotter.com/v2.0/{apikey}`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (2)

- `GETplaces` — `GET /places`: Returns possible modes of transportation between two cities.
- `GETroutes` — `GET /routes`

## Verify

Run `bun test` inside `packages/apisguru-apis-faretrotter.com-2.0-swagger/`.
