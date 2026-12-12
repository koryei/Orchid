---
name: apisguru-apis-lufthansa-com-public-1-0-openapi
description: Call the LH Public API API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lufthansa.com-public-1.0-openapi. Use when a task mentions LH Public API or operations such as CargoGetRouteFromDateProductCodeByOriginAndDestinationGet, CargoShipmentTrackingByAWBPrefixAndAWBNumberGet, OffersLoungesByLocationGet.
---

# LH Public API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LH Public API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lufthansa.com-public-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-lufthansa.com-public-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.lufthansa.com/v1`.
4. Authentication: OAuth 2.0 (`auth`).

## Operations (15)

- `CargoGetRouteFromDateProductCodeByOriginAndDestinationGet` — `GET /cargo/getRoute/{origin}-{destination}/{fromDate}/{productCode}`: Retrieve all flights
- `CargoShipmentTrackingByAWBPrefixAndAWBNumberGet` — `GET /cargo/shipmentTracking/{aWBPrefix}-{aWBNumber}`: Shipment Tracking
- `OffersLoungesByLocationGet` — `GET /offers/lounges/{location}`: Lounges
- `OffersSeatmapsDestinationDateCabinClassByFlightNumberAndOriginGet` — `GET /offers/seatmaps/{flightNumber}/{origin}/{destination}/{date}/{cabinClass}`: Seat Maps
- `OperationsFlightstatusArrivalsByAirportCodeAndFromDateTimeGet` — `GET /operations/flightstatus/arrivals/{airportCode}/{fromDateTime}`: Flight Status at Arrival Airport
- `OperationsFlightstatusDeparturesByAirportCodeAndFromDateTimeGet` — `GET /operations/flightstatus/departures/{airportCode}/{fromDateTime}`: Flight Status at Departure Airport
- `OperationsFlightstatusRouteDateByOriginAndDestinationGet` — `GET /operations/flightstatus/route/{origin}/{destination}/{date}`: Flight Status by Route
- `OperationsFlightstatusByFlightNumberAndDateGet` — `GET /operations/flightstatus/{flightNumber}/{date}`: Flight Status
- `OperationsSchedulesFromDateTimeByOriginAndDestinationGet` — `GET /operations/schedules/{origin}/{destination}/{fromDateTime}`: Flight Schedules
- `ReferencesAircraftByAircraftCodeGet` — `GET /references/aircraft/{aircraftCode}`: Aircraft
- `ReferencesAirlinesByAirlineCodeGet` — `GET /references/airlines/{airlineCode}`: Airlines
- `ReferencesAirportsNearestByLatitudeAndLongitudeGet` — `GET /references/airports/nearest/{latitude},{longitude}`: Nearest Airports
- `ReferencesAirportsByAirportCodeGet` — `GET /references/airports/{airportCode}`: Airports
- `ReferencesCitiesByCityCodeGet` — `GET /references/cities/{cityCode}`: Cities
- `ReferencesCountriesByCountryCodeGet` — `GET /references/countries/{countryCode}`: Countries

## Verify

Run `bun test` inside `packages/apisguru-apis-lufthansa.com-public-1.0-openapi/`.
