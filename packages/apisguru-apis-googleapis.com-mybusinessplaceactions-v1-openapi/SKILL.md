---
name: apisguru-apis-googleapis-com-mybusinessplaceactions-v1-openapi
description: Call the My Business Place Actions API API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinessplaceactions-v1-openapi. Use when a task mentions My Business Place Actions API or operations such as mybusinessplaceactions.placeActionTypeMetadata.list, mybusinessplaceactions.locations.placeActionLinks.get, mybusinessplaceactions.locations.placeActionLinks.delete.
---

# My Business Place Actions API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Place Actions API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinessplaceactions-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinessplaceactions-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinessplaceactions.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `mybusinessplaceactions.placeActionTypeMetadata.list` — `GET /v1/placeActionTypeMetadata`: Returns the list of available place action types for a location or country.
- `mybusinessplaceactions.locations.placeActionLinks.get` — `GET /v1/{name}`: Gets the specified place action link.
- `mybusinessplaceactions.locations.placeActionLinks.delete` — `DELETE /v1/{name}`: Deletes a place action link from the specified location.
- `mybusinessplaceactions.locations.placeActionLinks.patch` — `PATCH /v1/{name}`: Updates the specified place action link and returns it.
- `mybusinessplaceactions.locations.placeActionLinks.list` — `GET /v1/{parent}/placeActionLinks`: Lists the place action links for the specified location.
- `mybusinessplaceactions.locations.placeActionLinks.create` — `POST /v1/{parent}/placeActionLinks`: Creates a place action link associated with the specified location, and returns it.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinessplaceactions-v1-openapi/`.
