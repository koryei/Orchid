---
name: apisguru-apis-amadeus-com-amadeus-tours-and-activities-1-0-b05e8
description: Call the Tours and Activities API (version 1.0.2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amadeus.com-amadeus-tours-and-activities-1.0.2-swagger. Use when a task mentions Tours and Activities or operations such as ListActivities, ListActivitiesBySquare, GETActivity.
---

# Tours and Activities

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Tours and Activities API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amadeus.com-amadeus-tours-and-activities-1.0.2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amadeus.com-amadeus-tours-and-activities-1.0.2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://test.api.amadeus.com/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (3)

- `ListActivities` — `GET /shopping/activities`: Returns Activities around a given location
- `ListActivitiesBySquare` — `GET /shopping/activities/by-square`: Returns Activities around a given location
- `GETActivity` — `GET /shopping/activities/{activityId}`: Retrieve one activity by its id

## Verify

Run `bun test` inside `packages/apisguru-apis-amadeus.com-amadeus-tours-and-activities-1.0.2-swagger/`.
