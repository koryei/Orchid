---
name: apisguru-apis-wmata-com-rail-station-1-0-swagger
description: Call the Rail Station Information API (version 1.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-wmata.com-rail-station-1.0-swagger. Use when a task mentions Rail Station Information or operations such as 5476364f031f5909e4fe3314, 5476364f031f5909e4fe3316, 5476364f031f5909e4fe331b.
---

# Rail Station Information

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rail Station Information API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-wmata.com-rail-station-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-wmata.com-rail-station-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.wmata.com/Rail.svc`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (16)

- `5476364f031f5909e4fe3314` — `GET /Lines`: XML - Lines
- `5476364f031f5909e4fe3316` — `GET /Path`: XML - Path Between Stations
- `5476364f031f5909e4fe331b` — `GET /SrcStationToDstStationInfo`: XML - Station to Station Information
- `5476364f031f5909e4fe3317` — `GET /StationEntrances`: XML - Station Entrances
- `5476364f031f5909e4fe3318` — `GET /StationInfo`: XML - Station Information
- `5476364f031f5909e4fe3315` — `GET /StationParking`: XML - Parking Information
- `5476364f031f5909e4fe331a` — `GET /StationTimes`: XML - Station Timings
- `5476364f031f5909e4fe3319` — `GET /Stations`: XML - Station List
- `5476364f031f5909e4fe330c` — `GET /json/jLines`: JSON - Lines
- `5476364f031f5909e4fe330e` — `GET /json/jPath`: JSON - Path Between Stations
- `5476364f031f5909e4fe3313` — `GET /json/jSrcStationToDstStationInfo`: JSON - Station to Station Information
- `5476364f031f5909e4fe330f` — `GET /json/jStationEntrances`: JSON - Station Entrances
- `5476364f031f5909e4fe3310` — `GET /json/jStationInfo`: JSON - Station Information
- `5476364f031f5909e4fe330d` — `GET /json/jStationParking`: JSON - Parking Information
- `5476364f031f5909e4fe3312` — `GET /json/jStationTimes`: JSON - Station Timings
- `5476364f031f5909e4fe3311` — `GET /json/jStations`: JSON - Station List

## Verify

Run `bun test` inside `packages/apisguru-apis-wmata.com-rail-station-1.0-swagger/`.
