---
name: apisguru-apis-rapidapi-com-idealspot-geodata-1-0-openapi
description: Call the IdealSpot GeoData API (version 1.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rapidapi.com-idealspot-geodata-1.0-openapi. Use when a task mentions IdealSpot GeoData or operations such as FetchAvailableInsights, FetchInsightQueryParameters, QueryInsightatLocation.
---

# IdealSpot GeoData

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IdealSpot GeoData API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rapidapi.com-idealspot-geodata-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rapidapi.com-idealspot-geodata-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://idealspot-geodata.p.rapidapi.com/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `FetchAvailableInsights` — `GET /data/insights`: Fetch Available Insights
- `FetchInsightQueryParameters` — `GET /data/insights/{insight_id:}`: Fetch Insight Query Parameters
- `QueryInsightatLocation` — `GET /data/insights/{insight_id:}/query`: Query Insight at Location
- `FetchGeometries` — `GET /geometries/geometry`: Fetch Geometries
- `FetchAdministrativeRegionsusingLat/Lng` — `GET /geometries/regions/intersecting/{latitude}/{longitude}`: Fetch Administrative Regions using Lat/Lng
- `VehicleTrafficCountsforRoadSegment` — `GET /traffic/counts/{segment_id}`: Vehicle Traffic Counts for Road Segment
- `FetchNearestRoadSegments` — `GET /traffic/roads/nearest/{latitude}/{longitude}`: Fetch Nearest Road Segments

## Verify

Run `bun test` inside `packages/apisguru-apis-rapidapi.com-idealspot-geodata-1.0-openapi/`.
