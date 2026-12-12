---
name: apisguru-apis-surrey-ca-open511-0-1-swagger
description: Call the City of Surrey Open511 API API (version 0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-surrey.ca-open511-0.1-swagger. Use when a task mentions City of Surrey Open511 API or operations such as GET /areas, GET /events, GET /jurisdiction.
---

# City of Surrey Open511 API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the City of Surrey Open511 API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-surrey.ca-open511-0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-surrey.ca-open511-0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://data.surrey.ca/open511`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET /areas`: Provides the geographical boundaries for all the jurisdictions.
- `GET /events`: Provides real time traffic obstruction events.
- `GET /jurisdiction`: Lists the jurisdictions publishing data through this Open511 API implementation.
- `GET /jurisdictiongeography`: Provides the geographical boundaries for all the jurisdictions.

## Verify

Run `bun test` inside `packages/apisguru-apis-surrey.ca-open511-0.1-swagger/`.
