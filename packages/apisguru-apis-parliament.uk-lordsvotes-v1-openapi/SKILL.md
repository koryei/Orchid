---
name: apisguru-apis-parliament-uk-lordsvotes-v1-openapi
description: Call the Lords Votes API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-lordsvotes-v1-openapi. Use when a task mentions Lords Votes API or operations such as GET /data/Divisions/groupedbyparty, GET /data/Divisions/membervoting, GET /data/Divisions/search.
---

# Lords Votes API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Lords Votes API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-lordsvotes-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-lordsvotes-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `GET /data/Divisions/groupedbyparty`: Return Divisions results grouped by party
- `GET /data/Divisions/membervoting`: Return voting records for a Member
- `GET /data/Divisions/search`: Return a list of Divisions
- `GET /data/Divisions/searchTotalResults`: Return total results count
- `GET /data/Divisions/{divisionId}`: Return a Division

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-lordsvotes-v1-openapi/`.
