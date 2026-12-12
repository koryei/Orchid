---
name: apisguru-apis-meteosource-com-v1-openapi
description: Call the Interactive documentation for your Premium plan API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-meteosource.com-v1-openapi. Use when a task mentions Interactive documentation for your Premium plan or operations such as airqualityairqualityget, findplacesfindplacesget, findplacesprefixfindplacesprefixget.
---

# Interactive documentation for your Premium plan

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Interactive documentation for your Premium plan API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-meteosource.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-meteosource.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1/premium`.
4. Authentication: API key (`APIKeyHeader`).

## Operations (7)

- `airqualityairqualityget` — `GET /air_quality`: Returns air quality data for a single point (geographic name or GPS)
- `findplacesfindplacesget` — `GET /find_places`: Search for places. Complete words required.
- `findplacesprefixfindplacesprefixget` — `GET /find_places_prefix`: Prefix search for places. Useful for autocomplete forms.
- `mapmapget` — `GET /map`: Returns PNG weather map for given area and variable
- `nearestplacenearestplaceget` — `GET /nearest_place`: Returns the nearest named location for a given GPS coordinates.
- `pointpointget` — `GET /point`: Returns weather data for a single point (geographic name or GPS)
- `timemachinetimemachineget` — `GET /time_machine`: Returns weather data for a single location and given day in the past

## Verify

Run `bun test` inside `packages/apisguru-apis-meteosource.com-v1-openapi/`.
