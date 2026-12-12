---
name: apisguru-apis-deutschebahn-com-stada-2-2-01-swagger
description: Call the Stationsdatenbereitstellung API (version 2.2.01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-deutschebahn.com-stada-2.2.01-swagger. Use when a task mentions Stationsdatenbereitstellung or operations such as GET /stations, GET /stations/{id}, GET /szentralen.
---

# Stationsdatenbereitstellung

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Stationsdatenbereitstellung API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-deutschebahn.com-stada-2.2.01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-deutschebahn.com-stada-2.2.01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.deutschebahn.com/stada/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /stations`: This operation provides the master data for german railway stations.
- `GET /stations/{id}`: This operation provides the master data for a german railway station selected by its station-id.
- `GET /szentralen`: This operation provides the master data for 3-S-Zentralen.
- `GET /szentralen/{id}`: This operation provides the master data for 3-S-Zentralen select by its id.

## Verify

Run `bun test` inside `packages/apisguru-apis-deutschebahn.com-stada-2.2.01-swagger/`.
