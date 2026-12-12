---
name: apisguru-apis-graphhopper-com-1-0-0-openapi
description: Call the GraphHopper Directions API API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-graphhopper.com-1.0.0-openapi. Use when a task mentions GraphHopper Directions API or operations such as solveClusteringProblem, asyncClusteringProblem, getClusterSolution.
---

# GraphHopper Directions API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GraphHopper Directions API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-graphhopper.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-graphhopper.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://graphhopper.com/api/1`.
4. Authentication: API key (`apikey`).

## Operations (16)

- `solveClusteringProblem` — `POST /cluster`: POST Cluster Endpoint
- `asyncClusteringProblem` — `POST /cluster/calculate`: Batch Cluster Endpoint
- `getClusterSolution` — `GET /cluster/solution/{jobId}`: GET Batch Solution Endpoint
- `getGeocode` — `GET /geocode`: Geocoding Endpoint
- `getIsochrone` — `GET /isochrone`: Isochrone Endpoint
- `postGPX` — `POST /match`: Map-match a GPX file
- `getMatrix` — `GET /matrix`: GET Matrix Endpoint
- `postMatrix` — `POST /matrix`: POST Matrix Endpoint
- `calculateMatrix` — `POST /matrix/calculate`: Batch Matrix Endpoint
- `getMatrixSolution` — `GET /matrix/solution/{jobId}`: GET Batch Matrix Endpoint
- `getRoute` — `GET /route`: GET Route Endpoint
- `postRoute` — `POST /route`: POST Route Endpoint
- `GET /route/info`: Coverage information
- `solveVRP` — `POST /vrp`: POST route optimization problem
- `asyncVRP` — `POST /vrp/optimize`: POST route optimization problem (batch mode)
- `getSolution` — `GET /vrp/solution/{jobId}`: GET the solution (batch mode)

## Verify

Run `bun test` inside `packages/apisguru-apis-graphhopper.com-1.0.0-openapi/`.
