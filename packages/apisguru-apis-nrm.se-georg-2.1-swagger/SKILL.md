---
name: apisguru-apis-nrm-se-georg-2-1-swagger
description: Call the Georg API API (version 2.1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nrm.se-georg-2.1-swagger. Use when a task mentions Georg API or operations such as autoComplete, searchCoordinates, getReverseGeoCode.
---

# Georg API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Georg API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nrm.se-georg-2.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nrm.se-georg-2.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `autoComplete` — `GET /autocomplete`: Search
- `searchCoordinates` — `GET /coordinates`: Search coordinates in different formate
- `getReverseGeoCode` — `GET /reverse`: Get reverse geocoding
- `search` — `GET /search`: Get geocoding
- `uploadFile` — `POST /upload`: Batch upload

## Verify

Run `bun test` inside `packages/apisguru-apis-nrm.se-georg-2.1-swagger/`.
