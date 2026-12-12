---
name: apisguru-apis-googleapis-com-mybusinessbusinesscalls-v1-openapi
description: Call the My Business Business Calls API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinessbusinesscalls-v1-openapi. Use when a task mentions My Business Business Calls API or operations such as mybusinessbusinesscalls.locations.getBusinesscallssettings, mybusinessbusinesscalls.locations.updateBusinesscallssettings, mybusinessbusinesscalls.locations.businesscallsinsights.list.
---

# My Business Business Calls API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Business Calls API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinessbusinesscalls-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinessbusinesscalls-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinessbusinesscalls.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `mybusinessbusinesscalls.locations.getBusinesscallssettings` — `GET /v1/{name}`: Returns the Business calls settings resource for the given location.
- `mybusinessbusinesscalls.locations.updateBusinesscallssettings` — `PATCH /v1/{name}`: Updates the Business call settings for the specified location.
- `mybusinessbusinesscalls.locations.businesscallsinsights.list` — `GET /v1/{parent}/businesscallsinsights`: Returns insights for Business calls for a location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinessbusinesscalls-v1-openapi/`.
