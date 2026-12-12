---
name: apisguru-apis-ptv-vic-gov-au-v3-openapi
description: Call the PTV Timetable API - Version 3 API (version v3, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ptv.vic.gov.au-v3-openapi. Use when a task mentions PTV Timetable API - Version 3 or operations such as DeparturesGetForStop, DeparturesGetForStopAndRoute, DirectionsForRoute.
---

# PTV Timetable API - Version 3

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PTV Timetable API - Version 3 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ptv.vic.gov.au-v3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ptv.vic.gov.au-v3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://timetableapi.ptv.vic.gov.au`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 26 shown)

- `DeparturesGetForStop` — `GET /v3/departures/route_type/{route_type}/stop/{stop_id}`: View departures for all routes from a stop
- `DeparturesGetForStopAndRoute` — `GET /v3/departures/route_type/{route_type}/stop/{stop_id}/route/{route_id}`: View departures for a specific route from a stop
- `DirectionsForRoute` — `GET /v3/directions/route/{route_id}`: View directions that a route travels in
- `DirectionsForDirection` — `GET /v3/directions/{direction_id}`: View all routes for a direction of travel
- `DirectionsForDirectionAndType` — `GET /v3/directions/{direction_id}/route_type/{route_type}`: View all routes of a particular type for a direction of travel
- `DisruptionsGetAllDisruptions` — `GET /v3/disruptions`: View all disruptions for all route types
- `DisruptionsGetDisruptionModes` — `GET /v3/disruptions/modes`: Get all disruption modes
- `DisruptionsGetDisruptionsByRoute` — `GET /v3/disruptions/route/{route_id}`: View all disruptions for a particular route
- `DisruptionsGetDisruptionsByRouteAndStop` — `GET /v3/disruptions/route/{route_id}/stop/{stop_id}`: View all disruptions for a particular route and stop
- `DisruptionsGetDisruptionsByStop` — `GET /v3/disruptions/stop/{stop_id}`: View all disruptions for a particular stop
- `DisruptionsGetDisruptionById` — `GET /v3/disruptions/{disruption_id}`: View a specific disruption
- `FareEstimateGetFareEstimateByZone` — `GET /v3/fare_estimate/min_zone/{minZone}/max_zone/{maxZone}`: Estimate a fare by zone
- `OutletsGetAllOutlets` — `GET /v3/outlets`: List all ticket outlets
- `OutletsGetOutletsByGeolocation` — `GET /v3/outlets/location/{latitude},{longitude}`: List ticket outlets near a specific location
- `PatternsGetPatternByRun` — `GET /v3/pattern/run/{run_ref}/route_type/{route_type}`: View the stopping pattern for a specific trip/service run
- `RouteTypesGetRouteTypes` — `GET /v3/route_types`: View all route types and their names
- `RoutesOneOrMoreRoutes` — `GET /v3/routes`: View route names and numbers for all routes
- `RoutesRouteFromId` — `GET /v3/routes/{route_id}`: View route name and number for specific route ID
- `RunsForRoute` — `GET /v3/runs/route/{route_id}`: View all trip/service runs for a specific route ID
- `RunsForRouteAndRouteType` — `GET /v3/runs/route/{route_id}/route_type/{route_type}`: View all trip/service runs for a specific route ID and route type
- `RunsForRun` — `GET /v3/runs/{run_ref}`: View all trip/service runs for a specific runref
- `RunsForRunAndRouteType` — `GET /v3/runs/{run_ref}/route_type/{route_type}`: View the trip/service run for a specific runref and route type
- `SearchSearch` — `GET /v3/search/{search_term}`: View stops, routes and myki ticket outlets that match the search term
- `StopsStopsByGeolocation` — `GET /v3/stops/location/{latitude},{longitude}`: View all stops near a specific location
- `StopsStopsForRoute` — `GET /v3/stops/route/{route_id}/route_type/{route_type}`: View all stops on a specific route

## Verify

Run `bun test` inside `packages/apisguru-apis-ptv.vic.gov.au-v3-openapi/`.
