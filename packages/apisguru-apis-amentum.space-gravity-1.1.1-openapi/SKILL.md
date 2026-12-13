---
name: apisguru-apis-amentum-space-gravity-1-1-1-openapi
description: Call the Gravity API API (version 1.1.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amentum.space-gravity-1.1.1-openapi. Use when a task mentions Gravity API or operations such as app.apiegm2008.endpoints.EGM2008.calculateheight, app.apiegm2008.endpoints.EGM2008.calculateanomaly.
---

# Gravity API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gravity API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amentum.space-gravity-1.1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amentum.space-gravity-1.1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `app.apiegm2008.endpoints.EGM2008.calculateheight` — `GET /egm2008/geoid_height`: Calculate the geoid height
- `app.apiegm2008.endpoints.EGM2008.calculateanomaly` — `GET /egm2008/gravity_anomaly`: Calculate gravity anomaly values

## Verify

Run `bun test` inside `packages/apisguru-apis-amentum.space-gravity-1.1.1-openapi/`.
