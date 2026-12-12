---
name: apisguru-apis-tfl-gov-uk-v1-openapi
description: Call the Transport for London Unified API API (version v1, 84 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tfl.gov.uk-v1-openapi. Use when a task mentions Transport for London Unified API or operations such as AccidentStatsGet, AirQualityGet, BikePointGetAll.
---

# Transport for London Unified API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Transport for London Unified API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tfl.gov.uk-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tfl.gov.uk-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.digital.tfl.gov.uk`.
4. Authentication: API key (`apiKey`), API key (`appId`).

## Operations (25 of 84 shown)

- `AccidentStatsGet` — `GET /AccidentStats/{year}`: Gets all accident details for accidents occuring in the specified year
- `AirQualityGet` — `GET /AirQuality`: Gets air quality data feed
- `BikePointGetAll` — `GET /BikePoint`: Gets all bike point locations. The Place object has an addtionalProperties array which contains…
- `BikePointSearch` — `GET /BikePoint/Search`: Search for bike stations by their name, a bike point's name often contains information about the…
- `BikePointGet` — `GET /BikePoint/{id}`: Gets the bike point with the given id.
- `CabwiseGet` — `GET /Cabwise/search`: Gets taxis and minicabs contact information
- `JourneyJourneyResults` — `GET /Journey/JourneyResults/{from}/to/{to}`: Perform a Journey Planner search from the parameters specified in simple types
- `JourneyMeta` — `GET /Journey/Meta/Modes`: Gets a list of all of the available journey planner modes
- `LineMetaDisruptionCategories` — `GET /Line/Meta/DisruptionCategories`: Gets a list of valid disruption categories
- `LineMetaModes` — `GET /Line/Meta/Modes`: Gets a list of valid modes
- `LineMetaServiceTypes` — `GET /Line/Meta/ServiceTypes`: Gets a list of valid ServiceTypes to filter on
- `LineMetaSeverity` — `GET /Line/Meta/Severity`: Gets a list of valid severity codes
- `LineGetByMode` — `GET /Line/Mode/{modes}`: Gets lines that serve the given modes.
- `LineDisruptionByMode` — `GET /Line/Mode/{modes}/Disruption`: Get disruptions for all lines of the given modes.
- `LineRouteByMode` — `GET /Line/Mode/{modes}/Route`: Gets all lines and their valid routes for given modes, including the name and id of the…
- `LineStatusByMode` — `GET /Line/Mode/{modes}/Status`: Gets the line status of for all lines for the given modes
- `LineRoute` — `GET /Line/Route`: Get all valid routes for all lines, including the name and id of the originating and terminating…
- `LineSearch` — `GET /Line/Search/{query}`: Search for lines or routes matching the query string
- `LineStatusBySeverity` — `GET /Line/Status/{severity}`: Gets the line status for all lines with a given severity A list of valid severity codes can be…
- `LineGet` — `GET /Line/{ids}`: Gets lines that match the specified line ids.
- `LineArrivals` — `GET /Line/{ids}/Arrivals/{stopPointId}`: Get the list of arrival predictions for given line ids based at the given stop
- `LineDisruption` — `GET /Line/{ids}/Disruption`: Get disruptions for the given line ids
- `LineLineRoutesByIds` — `GET /Line/{ids}/Route`: Get all valid routes for given line ids, including the name and id of the originating and…
- `LineStatusByIds` — `GET /Line/{ids}/Status`: Gets the line status of for given line ids e.g Minor Delays
- `LineStatus` — `GET /Line/{ids}/Status/{StartDate}/to/{EndDate}`: Gets the line status for given line ids during the provided dates e.g Minor Delays

## Verify

Run `bun test` inside `packages/apisguru-apis-tfl.gov.uk-v1-openapi/`.
