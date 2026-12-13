---
name: apisguru-apis-amentum-space-space-radiation-1-1-2-openapi
description: Call the Space Radiation API API (version 1.1.2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amentum.space-spaceradiation-1.1.2-openapi. Use when a task mentions Space Radiation API or operations such as app.api.endpoints.GCR.calculatedlrflux, app.api.endpoints.TrappedRadiation.calculatefluxmean, app.api.endpoints.TrappedRadiation.calculatefluxpercentile.
---

# Space Radiation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Space Radiation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amentum.space-space_radiation-1.1.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amentum.space-space_radiation-1.1.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `app.api.endpoints.GCR.calculatedlrflux` — `GET /gcr/flux_dlr`: Calculate particle flux
- `app.api.endpoints.TrappedRadiation.calculatefluxmean` — `GET /trapped/flux_mean`: Calculate mean particle flux
- `app.api.endpoints.TrappedRadiation.calculatefluxpercentile` — `GET /trapped/flux_percentile`: Calculate percentile particle flux

## Verify

Run `bun test` inside `packages/apisguru-apis-amentum.space-space_radiation-1.1.2-openapi/`.
