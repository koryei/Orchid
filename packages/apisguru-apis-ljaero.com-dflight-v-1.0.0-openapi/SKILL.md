---
name: apisguru-apis-ljaero-com-dflight-v-1-0-0-openapi
description: Call the DFlight API API (version V 1.0.0, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ljaero.com-dflight-v-1.0.0-openapi. Use when a task mentions DFlight API or operations such as aerodromesbydistanceusv1aerodromesdistancequerypost, aerodromesbypolyusv1aerodromespolygonquerypost, aerodromesbyrouteusv1aerodromesroutequerypost.
---

# DFlight API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DFlight API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ljaero.com-dflight-v-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ljaero.com-dflight-v-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dflight-api.ljaero.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (24)

- `aerodromesbydistanceusv1aerodromesdistancequerypost` — `POST /us/v1/aerodromes/distance-query`: Retrieve aerodromes within given distance of location.
- `aerodromesbypolyusv1aerodromespolygonquerypost` — `POST /us/v1/aerodromes/polygon-query`: Retrieve aerodromes located within given area.
- `aerodromesbyrouteusv1aerodromesroutequerypost` — `POST /us/v1/aerodromes/route-query`: Retrieve aerodromes found along a route.
- `aspbydistanceusv1airspacedistancequerypost` — `POST /us/v1/airspace/distance-query`: Retrieve all requested types of airspace located within given distance of location.
- `aspbypolyusv1airspacepolygonquerypost` — `POST /us/v1/airspace/polygon-query`: Retrieve all requested types of airspace located within given GeoJSON Polygon.
- `aspbyrouteusv1airspaceroutequerypost` — `POST /us/v1/airspace/route-query`: Retrieve all requested types of airspace traversed by route.
- `obstaclesbydistanceusv1obstaclesdistancequerypost` — `POST /us/v1/obstacles/distance-query`: Retrieve obstacles within given distance of location.
- `obstaclesbypolyusv1obstaclespolygonquerypost` — `POST /us/v1/obstacles/polygon-query`: Retrieve obstacles located within given area.
- `obstaclesbyrouteusv1obstaclesroutequerypost` — `POST /us/v1/obstacles/route-query`: Retrieve obstacles found along a route.
- `tfrbydistanceusv1restrictionsdistancequerypost` — `POST /us/v1/restrictions/distance-query`: Retrieve flight restrictions applicable within given distance of location.
- `tfrbypolyusv1restrictionspolygonquerypost` — `POST /us/v1/restrictions/polygon-query`: Retrieve flight restrictions applicable within given area.
- `tfrbyrouteusv1restrictionsroutequerypost` — `POST /us/v1/restrictions/route-query`: Retrieve flight restrictions applicable along route.
- `ssabydistanceusv1ssadistancequerypost` — `POST /us/v1/ssa/distance-query`: Retrieve all special security areas located within given distance of location.
- `ssabypolyusv1ssapolygonquerypost` — `POST /us/v1/ssa/polygon-query`: Retrieve all special security areas located within given GeoJSON Polygon.
- `ssabyrouteusv1ssaroutequerypost` — `POST /us/v1/ssa/route-query`: Retrieve all special security areas traversed by route.
- `uoabydistanceusv1uoadistancequerypost` — `POST /us/v1/uoa/distance-query`: Retrieve UAS Operating Areas (UOAs) found within given distance of location.
- `uoabypolyusv1uoapolygonquerypost` — `POST /us/v1/uoa/polygon-query`: Retrieve UAS Operating Areas (UOAs) found within given area.
- `uoabyrouteusv1uoaroutequerypost` — `POST /us/v1/uoa/route-query`: Retrieve UAS Operating Areas (UOAs) found along route.
- `venbydistanceusv1venuesdistancequerypost` — `POST /us/v1/venues/distance-query`: Retrieve all restricted public venues located within given distance of location.
- `venbypolyusv1venuespolygonquerypost` — `POST /us/v1/venues/polygon-query`: Retrieve all restricted public venues located within given GeoJSON Polygon.
- `venbyrouteusv1venuesroutequerypost` — `POST /us/v1/venues/route-query`: Retrieve all restricted public venues traversed by route.
- `wxbydistanceusv1wxforecastdistancequerypost` — `POST /us/v1/wx-forecast/distance-query`: Retrieve forecast values within given distance of location for all requested weather elements and…
- `wxbypolyusv1wxforecastpolygonquerypost` — `POST /us/v1/wx-forecast/polygon-query`: Retrieve forecast values within given GeoJSON polygon for all requested weather elements and time…
- `wxbyrouteusv1wxforecastroutequerypost` — `POST /us/v1/wx-forecast/route-query`: Retrieve forecast values along a route for all requested weather elements and time periods.

## Verify

Run `bun test` inside `packages/apisguru-apis-ljaero.com-dflight-v-1.0.0-openapi/`.
