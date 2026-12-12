---
name: apisguru-apis-refugerestrooms-org-0-0-1-swagger
description: Call the Refuge Restrooms API API (version 0.0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-refugerestrooms.org-0.0.1-swagger. Use when a task mentions Refuge Restrooms API or operations such as getV1Restrooms, getV1RestroomsByDate, getV1RestroomsByLocation.
---

# Refuge Restrooms API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Refuge Restrooms API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-refugerestrooms.org-0.0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-refugerestrooms.org-0.0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//www.refugerestrooms.org/api`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `getV1Restrooms` — `GET /v1/restrooms`: Get all restroom records ordered by date descending.
- `getV1RestroomsByDate` — `GET /v1/restrooms/by_date`: Search for restroom records updated or created on or after a given date
- `getV1RestroomsByLocation` — `GET /v1/restrooms/by_location`: Search by location.
- `getV1RestroomsSearch` — `GET /v1/restrooms/search`: Perform full-text search of restroom records.

## Verify

Run `bun test` inside `packages/apisguru-apis-refugerestrooms.org-0.0.1-swagger/`.
