---
name: apisguru-apis-npr-org-station-finder-3-swagger
description: Call the NPR Station Finder Service API (version 3, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-npr.org-station-finder-3-swagger. Use when a task mentions NPR Station Finder Service or operations such as searchStations, getStationById.
---

# NPR Station Finder Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NPR Station Finder Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-npr.org-station-finder-3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-npr.org-station-finder-3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://station.api.npr.org`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (2)

- `searchStations` — `GET /v3/stations`: List stations close to you or filter by search criteria
- `getStationById` — `GET /v3/stations/{stationId}`: Retrieve metadata for the station with the given numeric ID

## Verify

Run `bun test` inside `packages/apisguru-apis-npr.org-station-finder-3-swagger/`.
