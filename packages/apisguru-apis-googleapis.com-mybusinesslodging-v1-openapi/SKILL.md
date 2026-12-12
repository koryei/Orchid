---
name: apisguru-apis-googleapis-com-mybusinesslodging-v1-openapi
description: Call the My Business Lodging API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinesslodging-v1-openapi. Use when a task mentions My Business Lodging API or operations such as mybusinesslodging.locations.getLodging, mybusinesslodging.locations.updateLodging, mybusinesslodging.locations.lodging.getGoogleUpdated.
---

# My Business Lodging API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Lodging API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinesslodging-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinesslodging-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinesslodging.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `mybusinesslodging.locations.getLodging` — `GET /v1/{name}`: Returns the Lodging of a specific location.
- `mybusinesslodging.locations.updateLodging` — `PATCH /v1/{name}`: Updates the Lodging of a specific location.
- `mybusinesslodging.locations.lodging.getGoogleUpdated` — `GET /v1/{name}:getGoogleUpdated`: Returns the Google updated Lodging of a specific location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinesslodging-v1-openapi/`.
