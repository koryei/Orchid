---
name: apisguru-apis-wmata-com-bus-route-1-0-swagger
description: Call the Bus Route and Stop Methods API (version 1.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wmata.com-bus-route-1.0-swagger. Use when a task mentions Bus Route and Stop Methods or operations such as 5476362a281d830c946a3d6e, 5476362a281d830c946a3d6f, 5476362a281d830c946a3d71.
---

# Bus Route and Stop Methods

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bus Route and Stop Methods API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wmata.com-bus-route-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wmata.com-bus-route-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.wmata.com/Bus.svc`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (12)

- `5476362a281d830c946a3d6e` — `GET /BusPositions`: XML - Bus Position
- `5476362a281d830c946a3d6f` — `GET /RouteDetails`: XML - Path Details
- `5476362a281d830c946a3d71` — `GET /RouteSchedule`: XML - Schedule
- `5476362a281d830c946a3d70` — `GET /Routes`: XML - Routes
- `5476362a281d830c946a3d72` — `GET /StopSchedule`: XML - Schedule at Stop
- `5476362a281d830c946a3d73` — `GET /Stops`: XML - Stop Search
- `5476362a281d830c946a3d68` — `GET /json/jBusPositions`: JSON - Bus Position
- `5476362a281d830c946a3d69` — `GET /json/jRouteDetails`: JSON - Path Details
- `5476362a281d830c946a3d6b` — `GET /json/jRouteSchedule`: JSON - Schedule
- `5476362a281d830c946a3d6a` — `GET /json/jRoutes`: JSON - Routes
- `5476362a281d830c946a3d6c` — `GET /json/jStopSchedule`: JSON - Schedule at Stop
- `5476362a281d830c946a3d6d` — `GET /json/jStops`: JSON - Stop Search

## Verify

Run `bun test` inside `packages/apisguru-apis-wmata.com-bus-route-1.0-swagger/`.
