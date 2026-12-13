---
name: apisguru-apis-amentum-space-atmosphere-1-1-1-openapi
description: Call the Atmosphere API API (version 1.1.1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amentum.space-atmosphere-1.1.1-openapi. Use when a task mentions Atmosphere API or operations such as app.api.endpoints.JB2008.sampleatmosphere, app.api.endpoints.NRLMSISE00.sampleatmosphere, app.apiwfs.endpoints.WFS.getvalues.
---

# Atmosphere API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Atmosphere API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amentum.space-atmosphere-1.1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amentum.space-atmosphere-1.1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `app.api.endpoints.JB2008.sampleatmosphere` — `GET /jb2008`: Compute atmospheric density and temperatures
- `app.api.endpoints.NRLMSISE00.sampleatmosphere` — `GET /nrlmsise00`: Compute atmospheric composition, density, and temperatures
- `app.apiwfs.endpoints.WFS.getvalues` — `GET /wam-ipe`: Forecast winds, ion and molecular densities, and temperatures in the atmosphere

## Verify

Run `bun test` inside `packages/apisguru-apis-amentum.space-atmosphere-1.1.1-openapi/`.
