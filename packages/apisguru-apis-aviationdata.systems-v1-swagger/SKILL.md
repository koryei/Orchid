---
name: apisguru-apis-aviationdata-systems-v1-swagger
description: Call the AviationData.Systems Airports API V1 API (version v1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-aviationdata.systems-v1-swagger. Use when a task mentions AviationData.Systems Airports API V1 or operations such as AutoCompleteAirportNameAirportNameSearch, AirportIATAAirportIATASearch, AirportDetailsAirportNameSearch.
---

# AviationData.Systems Airports API V1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AviationData.Systems Airports API V1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-aviationdata.systems-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-aviationdata.systems-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.aviationdata.systems`.
4. Authentication: HTTP Basic (`basic`).

## Operations (6)

- `AutoCompleteAirportNameAirportNameSearch` — `GET /v1/airport/autocomplete/{airport_name}`: Autocomplete airport names. Returns a maximum of 10 airport names.
- `AirportIATAAirportIATASearch` — `GET /v1/airport/iata/{airport_iata}`: Search for airport by IATA code
- `AirportDetailsAirportNameSearch` — `GET /v1/airport/name/{airport_name}`: Search for airport by name
- `NearestAirportsNearestAirportList` — `GET /v1/airport/nearest/{result_count}/{latitude}/{longitude}`: Search for airports by location
- `CountryAirportListCountryAirportList` — `GET /v1/country/code/{country_code}`: Country airports. Returns a list of airports for a country code(ISO 3166-1 alpha-2 code)
- `CountryListCountryAirportList` — `GET /v1/country_list`: Country list. Returns a list of countries where airport data is available

## Verify

Run `bun test` inside `packages/apisguru-apis-aviationdata.systems-v1-swagger/`.
