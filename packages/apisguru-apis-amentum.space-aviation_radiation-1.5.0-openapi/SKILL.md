---
name: apisguru-apis-amentum-space-aviation-radiation-1-5-0-openapi
description: Call the Aviation Radiation API API (version 1.5.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amentum.space-aviationradiation-1.5.0-openapi. Use when a task mentions Aviation Radiation API or operations such as app.apicari7.endpoints.CARI7.ambientdose, app.apicari7.endpoints.CARI7.effectivedose, app.apiparma.endpoints.PARMA.ambientdose.
---

# Aviation Radiation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Aviation Radiation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amentum.space-aviation_radiation-1.5.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amentum.space-aviation_radiation-1.5.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `app.apicari7.endpoints.CARI7.ambientdose` — `GET /cari7/ambient_dose`: The ambient dose equivalent rate calculated for a single particle type, or accumulated over all…
- `app.apicari7.endpoints.CARI7.effectivedose` — `GET /cari7/effective_dose`: The effective dose rate calculated for a single particle type, or accumulated over all particle…
- `app.apiparma.endpoints.PARMA.ambientdose` — `GET /parma/ambient_dose`: The ambient dose equivalent rate calculated for a single particle type, or accumulated over all…
- `app.apiparma.endpoints.PARMA.differentialintensity` — `GET /parma/differential_intensity`: The energy differential intensity of a particle at a given zenith angle.
- `app.apiparma.endpoints.PARMA.effectivedose` — `GET /parma/effective_dose`: The effective dose rate calculated for a single particle type, or accumulated over all particle…
- `app.apiicaro.endpoints.ICARO.ambientdose` — `GET /route/ambient_dose`: Calculate the ambient equivalent dose along a great circle flight route.
- `app.apiicaro.endpoints.ICARO.effectivedose` — `GET /route/effective_dose`: Calculate the total effective dose along a great circle flight route.

## Verify

Run `bun test` inside `packages/apisguru-apis-amentum.space-aviation_radiation-1.5.0-openapi/`.
