---
name: apisguru-apis-tomtom-com-routing-1-0-0-openapi
description: Call the Routing API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tomtom.com-routing-1.0.0-openapi. Use when a task mentions Routing or operations such as GET /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}, POST /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}, GET /routing/{versionNumber}/calculateRoute/{locations}/{contentType}.
---

# Routing

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Routing API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tomtom.com-routing-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tomtom.com-routing-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.tomtom.com`.
4. Authentication: API key (`apikey`).

## Operations (4)

- `GET /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}`: Reachable Range
- `POST /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}`: Reachable Range
- `GET /routing/{versionNumber}/calculateRoute/{locations}/{contentType}`: Calculate Route
- `POST /routing/{versionNumber}/calculateRoute/{locations}/{contentType}`: Calculate Route

## Verify

Run `bun test` inside `packages/apisguru-apis-tomtom.com-routing-1.0.0-openapi/`.
