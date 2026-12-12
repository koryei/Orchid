---
name: apisguru-apis-deutschebahn-com-reisezentren-v1-openapi
description: Call the Reisezentren-API API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-deutschebahn.com-reisezentren-v1-openapi. Use when a task mentions Reisezentren-API or operations such as GET /reisezentren, GET /reisezentren/loc/{lat}/{lon}, GET /reisezentren/loc/{lat}/{lon}/{dist}.
---

# Reisezentren-API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Reisezentren-API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-deutschebahn.com-reisezentren-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-deutschebahn.com-reisezentren-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.deutschebahn.com/reisezentren/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /reisezentren`: Get all station infos
- `GET /reisezentren/loc/{lat}/{lon}`: Get information about a station near a location
- `GET /reisezentren/loc/{lat}/{lon}/{dist}`: Get stations in a given radius
- `GET /reisezentren/{id}`: Get information about a specific station

## Verify

Run `bun test` inside `packages/apisguru-apis-deutschebahn.com-reisezentren-v1-openapi/`.
