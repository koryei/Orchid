---
name: apisguru-apis-sportsdata-io-nascar-v2-1-0-openapi
description: Call the NASCAR v2 API (version 1.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sportsdata.io-nascar-v2-1.0-openapi. Use when a task mentions NASCAR v2 or operations such as DriverRaceProjectionsEntryList, DriverDetails, Drivers.
---

# NASCAR v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NASCAR v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sportsdata.io-nascar-v2-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sportsdata.io-nascar-v2-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://azure-api.sportsdata.io/nascar/v2`.
4. Authentication: API key (`apiKeyHeader`), API key (`apiKeyQuery`).

## Operations (6)

- `DriverRaceProjectionsEntryList` — `GET /{format}/DriverRaceProjections/{raceid}`: Driver Race Projections (Entry List)
- `DriverDetails` — `GET /{format}/driver/{driverid}`: Driver Details
- `Drivers` — `GET /{format}/drivers`: Drivers
- `RaceResults` — `GET /{format}/raceresult/{raceid}`: Race Results
- `RacesSchedule` — `GET /{format}/races/{season}`: Races / Schedule
- `Series` — `GET /{format}/series`: Series

## Verify

Run `bun test` inside `packages/apisguru-apis-sportsdata.io-nascar-v2-1.0-openapi/`.
