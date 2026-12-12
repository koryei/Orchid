---
name: apisguru-apis-bkk-hu-1-0-1-openapi
description: Call the realCity Query Server API API (version 1.0.1, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bkk.hu-1.0.1-openapi. Use when a task mentions realCity Query Server API or operations such as searchAlerts, getArrivalsAndDeparturesForLocation, getArrivalsAndDeparturesForStop.
---

# realCity Query Server API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the realCity Query Server API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bkk.hu-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bkk.hu-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://futar.bkk.hu/api/query/v1/ws`.
4. Authentication: API key (`ApiKeyQuery`).

## Operations (23)

- `searchAlerts` — `GET /{dialect}/api/where/alert-search`
- `getArrivalsAndDeparturesForLocation` — `GET /{dialect}/api/where/arrivals-and-departures-for-location`
- `getArrivalsAndDeparturesForStop` — `GET /{dialect}/api/where/arrivals-and-departures-for-stop`
- `getBicycleRentalStations` — `GET /{dialect}/api/where/bicycle-rental`
- `bookingRedirect` — `GET /{dialect}/api/where/booking-redirect`
- `getMetadata` — `GET /{dialect}/api/where/metadata`
- `getMultiRouteDetails` — `GET /{dialect}/api/where/multi-route-details`
- `searchForOnboardDepartVehicles` — `POST /{dialect}/api/where/onboard-depart-search`
- `planAccess` — `GET /{dialect}/api/where/plan-access`
- `planTrip` — `GET /{dialect}/api/where/plan-trip`
- `getReferences` — `GET /{dialect}/api/where/references`
- `getRouteDetails` — `GET /{dialect}/api/where/route-details`
- `getRouteDetailsForStop` — `GET /{dialect}/api/where/route-details-for-stop`
- `getScheduleForStop` — `GET /{dialect}/api/where/schedule-for-stop`
- `search` — `GET /{dialect}/api/where/search`
- `getStatistics` — `GET /{dialect}/api/where/statistics`
- `getStopsForLocation` — `GET /{dialect}/api/where/stops-for-location`
- `getTicketingData` — `GET /{dialect}/api/where/ticketing-locations`
- `getTripDetails` — `GET /{dialect}/api/where/trip-details`
- `getVehicleForTrip` — `GET /{dialect}/api/where/vehicle-for-trip`
- `getVehiclesForLocation` — `GET /{dialect}/api/where/vehicles-for-location`
- `getVehiclesForRoute` — `GET /{dialect}/api/where/vehicles-for-route`
- `getVehiclesForStop` — `GET /{dialect}/api/where/vehicles-for-stop`

## Verify

Run `bun test` inside `packages/apisguru-apis-bkk.hu-1.0.1-openapi/`.
