---
name: apisguru-apis-bandsintown-com-3-0-0-swagger
description: Call the Bandsintown API API (version 3.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bandsintown.com-3.0.0-swagger. Use when a task mentions Bandsintown API or operations such as artist, artistEvents.
---

# Bandsintown API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bandsintown API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bandsintown.com-3.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bandsintown.com-3.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rest.bandsintown.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `artist` — `GET /artists/{artistname}`: Get artist information
- `artistEvents` — `GET /artists/{artistname}/events`: Get upcoming, past, or all artist events, or events within a date range

## Verify

Run `bun test` inside `packages/apisguru-apis-bandsintown.com-3.0.0-swagger/`.
