---
name: apisguru-apis-surrey-ca-trafficloops-0-1-swagger
description: Call the City of Surrey Traffic Loop Count API. API (version 0.1, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-surrey.ca-trafficloops-0.1-swagger. Use when a task mentions City of Surrey Traffic Loop Count API. or operations such as GET /TrafficLoopCounts.fmw, GET /TrafficLoops.fmw.
---

# City of Surrey Traffic Loop Count API.

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the City of Surrey Traffic Loop Count API. API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-surrey.ca-trafficloops-0.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-surrey.ca-trafficloops-0.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://gis.surrey.ca:8080/fmedatastreaming/TrafficLoopCount`.
4. Authentication: none declared in the OpenAPI document.

## Operations (2)

- `GET /TrafficLoopCounts.fmw`: Provides traffic loop counts for the input time interval.
- `GET /TrafficLoops.fmw`: Provides all the traffic loops maintained by the City of Surrey in GeoJSON format.

## Verify

Run `bun test` inside `packages/apisguru-apis-surrey.ca-trafficloops-0.1-swagger/`.
