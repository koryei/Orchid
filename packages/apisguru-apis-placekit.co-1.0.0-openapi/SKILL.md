---
name: apisguru-apis-placekit-co-1-0-0-openapi
description: Call the PlaceKit API Reference API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-placekit.co-1.0.0-openapi. Use when a task mentions PlaceKit API Reference or operations such as reverse, search.
---

# PlaceKit API Reference

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PlaceKit API Reference API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-placekit.co-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-placekit.co-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.placekit.co`.
4. Authentication: API key (`apikey`).

## Operations (2)

- `reverse` — `POST /reverse`: Reverse geocoding
- `search` — `POST /search`: Search for addresses

## Verify

Run `bun test` inside `packages/apisguru-apis-placekit.co-1.0.0-openapi/`.
