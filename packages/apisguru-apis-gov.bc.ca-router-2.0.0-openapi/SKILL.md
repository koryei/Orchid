---
name: apisguru-apis-gov-bc-ca-router-2-0-0-openapi
description: Call the BC Route Planner REST API API (version 2.0.0, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-router-2.0.0-openapi. Use when a task mentions BC Route Planner REST API or operations such as GET /directions.{outputFormat}, POST /directions.{outputFormat}, GET /distance.{outputFormat}.
---

# BC Route Planner REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BC Route Planner REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-router-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-router-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://router.api.gov.bc.ca/`.
4. Authentication: API key (`apikey`).

## Operations (24)

- `GET /directions.{outputFormat}`: Get the directions, path, distance and travel time between a series of geographic points
- `POST /directions.{outputFormat}`: Get the directions, path, distance and travel time between a series of geographic points
- `GET /distance.{outputFormat}`: Get distance and travel time between two geographic points
- `POST /distance.{outputFormat}`: Get distance and travel time between two geographic points
- `GET /distance/betweenPairs.{outputFormat}`: Get distance and travel time between each pair of geographic points
- `POST /distance/betweenPairs.{outputFormat}`: Get distance and travel time between each pair of geographic points
- `GET /optimalDirections.{outputFormat}`: Get the directions, optimal path, distance and travel time between a start point and a series of…
- `POST /optimalDirections.{outputFormat}`: Get the directions, optimal path, distance and travel time between a start point and one or more…
- `GET /optimalRoute.{outputFormat}`: Get the optimal path, distance and travel time between a start point and a series of end points…
- `POST /optimalRoute.{outputFormat}`: Get the path, distance and travel time between a start point and a series of end points which are…
- `GET /route.{outputFormat}`: Get the path, distance and travel time between a series of geographic points
- `POST /route.{outputFormat}`: Get the path, distance and travel time between a series of geographic points
- `GET /truck/directions.{outputFormat}`: Get the directions, path, distance and travel time between a series of geographic points for a…
- `POST /truck/directions.{outputFormat}`: Get the directions, path, distance and travel time between a series of geographic points
- `GET /truck/distance.{outputFormat}`: Get distance and travel time between two geographic points for a commercial vehicle
- `POST /truck/distance.{outputFormat}`: Get distance and travel time between two geographic points
- `GET /truck/distance/betweenPairs.{outputFormat}`: Get distance and travel time between each pair of geographic points for a commercial vehicle
- `POST /truck/distance/betweenPairs.{outputFormat}`: Get distance and travel time between each pair of geographic points
- `GET /truck/optimalDirections.{outputFormat}`: Get the directions, optimal path, distance and travel time between a start point and a series of…
- `POST /truck/optimalDirections.{outputFormat}`: Get the directions, optimal path, distance and travel time between a start point and one or more…
- `GET /truck/optimalRoute.{outputFormat}`: Get the optimal path, distance and travel time between a start point and a series of end points…
- `POST /truck/optimalRoute.{outputFormat}`: Get the path, distance and travel time between a start point and a series of end points which are…
- `GET /truck/route.{outputFormat}`: Get the path, distance and travel time between a series of geographic points for a commercial…
- `POST /truck/route.{outputFormat}`: Get the path, distance and travel time between a series of geographic points

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-router-2.0.0-openapi/`.
