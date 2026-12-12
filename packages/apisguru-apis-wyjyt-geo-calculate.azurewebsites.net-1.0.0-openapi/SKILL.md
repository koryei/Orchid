---
name: apisguru-apis-wyjyt-geo-calculate-azurewebsites-net-1-0-0-1c9db
description: Call the Wyjyt - Geo Calculate API (version 1.0.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wyjyt-geo-calculate.azurewebsites.net-1.0.0-openapi. Use when a task mentions Wyjyt - Geo Calculate or operations such as Convert, Distance, Fence.
---

# Wyjyt - Geo Calculate

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Wyjyt - Geo Calculate API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wyjyt-geo-calculate.azurewebsites.net-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wyjyt-geo-calculate.azurewebsites.net-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://wyjyt-geo-calculate.azurewebsites.net/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `Convert` — `POST /Convert`: Convert the list of geo coordinates to a standard format - (latlon utm mgrs ecef epsg3857 georef…
- `Distance` — `POST /Distance`: Calculate the distance between two geo coordinates.
- `Fence` — `POST /Fence`: Check if a list of coordinates are inside of a fence of coordinates.
- `Sky` — `POST /Sky`: Calculate sun, moon, eclipse and sky information for the date and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-wyjyt-geo-calculate.azurewebsites.net-1.0.0-openapi/`.
