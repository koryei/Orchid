---
name: apisguru-apis-va-gov-facilities-0-0-1-openapi
description: Call the VA Facilities API (version 0.0.1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-va.gov-facilities-0.0.1-openapi. Use when a task mentions VA Facilities or operations such as getFacilitiesByLocation, getAllFacilities, getFacilityById.
---

# VA Facilities

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VA Facilities API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-va.gov-facilities-0.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-va.gov-facilities-0.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `getFacilitiesByLocation` — `GET /facilities`: Query facilities by location or IDs, with optional filters
- `getAllFacilities` — `GET /facilities/all`: Bulk download information for all facilities
- `getFacilityById` — `GET /facilities/{id}`: Retrieve a specific facility by ID
- `getFacilityIds` — `GET /ids`: Bulk download of all facility IDs
- `getNearbyFacilities` — `GET /nearby`: Retrieve all VA health facilities reachable by driving within the specified time period

## Verify

Run `bun test` inside `packages/apisguru-apis-va.gov-facilities-0.0.1-openapi/`.
