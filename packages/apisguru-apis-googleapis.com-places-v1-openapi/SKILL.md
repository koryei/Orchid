---
name: apisguru-apis-googleapis-com-places-v1-openapi
description: Call the Places API (New) API (version v1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-places-v1-openapi. Use when a task mentions Places API (New) or operations such as places.places.autocomplete, places.places.searchNearby, places.places.searchText.
---

# Places API (New)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Places API (New) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-places-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-places-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://places.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `places.places.autocomplete` — `POST /v1/places:autocomplete`: Returns predictions for the given input.
- `places.places.searchNearby` — `POST /v1/places:searchNearby`: Search for places near locations.
- `places.places.searchText` — `POST /v1/places:searchText`: Text query based place search.
- `places.places.photos.getMedia` — `GET /v1/{name}`: Get a photo media with a photo reference string.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-places-v1-openapi/`.
