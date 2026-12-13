---
name: apisguru-apis-here-com-positioning-2-1-1-openapi
description: Call the HERE Network Positioning API v2 API (version 2.1.1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-here.com-positioning-2.1.1-openapi. Use when a task mentions HERE Network Positioning API v2 or operations such as getHealth, postLocate, getApiVersion.
---

# HERE Network Positioning API v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HERE Network Positioning API v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-here.com-positioning-2.1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-here.com-positioning-2.1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://positioning.hereapi.com/v2`.
4. Authentication: API key (`APIKey`), HTTP Bearer (`AccessToken`).

## Operations (3)

- `getHealth` — `GET /health`: Service health
- `postLocate` — `POST /locate`: Location query
- `getApiVersion` — `GET /version`: API version

## Verify

Run `bun test` inside `packages/apisguru-apis-here.com-positioning-2.1.1-openapi/`.
