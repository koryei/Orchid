---
name: apisguru-apis-bkk-hu-1-0-1-openapi
description: Call the realCity Query Server API (BKK FUTÁR public transport, Budapest) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bkk.hu-1.0.1-openapi. Use when a task mentions BKK, Budapest transit, realCity, or operations such as planTrip, getStopsForLocation, getVehiclesForStop.
---

# realCity Query Server API

<!-- orchid-docs: polished -->

This package wraps the BKK FUTÁR realCity Query Server API (version 1.0.1, 23 operations). It ships two things: a typed TypeScript client and an MCP (Model Context Protocol) server whose tools let an AI assistant call the same API.

## When to use this

Use this package when a task involves Budapest public transport data, for example:

- "Plan a tram and metro trip from Deák tér to Széll Kálmán tér."
- "Which stops are within 300 metres of this address?"
- "Where are the vehicles on route BKK_3040 right now?"
- "Show me the timetable for stop BKK_F01294 tomorrow."
- "Are there any alerts affecting route BKK_5100?"
- "Which bike rental stations are nearby?"
- "Where can I buy a ticket near the Lehel tér metro station?"
- "Which vehicle is serving trip BKK_C3135012112?"

Typical trigger words: BKK, FUTÁR, realCity, Budapest transit, tram, metro, stop, route, timetable, arrivals, departures, travel plan.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bkk.hu-1.0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id); `OrchidClient` and `createClient` expose one typed method per operation.
2. MCP: the tools live in `packages/apisguru-apis-bkk.hu-1.0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpServer(client)` bundles them behind `listTools` and `callTool`.
3. Base URL: `https://futar.bkk.hu/api/query/v1/ws`.
4. Authentication: API key, sent as the `key` query parameter. Pass it as `apiKey` when you build the client, or per call in the MCP tools.
5. Every call needs `dialect`, which is `otp` or `mobile`.

## Operations (23)

- `searchAlerts`: `GET /{dialect}/api/where/alert-search` (find alerts by text, id or time interval)
- `getArrivalsAndDeparturesForLocation`: `GET /{dialect}/api/where/arrivals-and-departures-for-location` (arrivals for an area)
- `getArrivalsAndDeparturesForStop`: `GET /{dialect}/api/where/arrivals-and-departures-for-stop` (arrivals for stops)
- `getBicycleRentalStations`: `GET /{dialect}/api/where/bicycle-rental` (bike rental stations)
- `bookingRedirect`: `GET /{dialect}/api/where/booking-redirect` (returns `{ status, location }` for the booking page)
- `getMetadata`: `GET /{dialect}/api/where/metadata` (validity period, bounding box, time zone)
- `getMultiRouteDetails`: `GET /{dialect}/api/where/multi-route-details` (several routes at once)
- `searchForOnboardDepartVehicles`: `POST /{dialect}/api/where/onboard-depart-search` (JSON body of positions)
- `planAccess`: `GET /{dialect}/api/where/plan-access` (accessible trip planning)
- `planTrip`: `GET /{dialect}/api/where/plan-trip` (trip planning; `fromPlace` and `toPlace` as `name::place`)
- `getReferences`: `GET /{dialect}/api/where/references` (resolve ids to full objects)
- `getRouteDetails`: `GET /{dialect}/api/where/route-details` (route variants and alerts)
- `getRouteDetailsForStop`: `GET /{dialect}/api/where/route-details-for-stop` (routes serving a stop)
- `getScheduleForStop`: `GET /{dialect}/api/where/schedule-for-stop` (timetable of a stop)
- `search`: `GET /{dialect}/api/where/search` (text or map-centre search)
- `getStatistics`: `GET /{dialect}/api/where/statistics` (health probe)
- `getStopsForLocation`: `GET /{dialect}/api/where/stops-for-location` (stops near a point)
- `getTicketingData`: `GET /{dialect}/api/where/ticketing-locations` (ticket offices and products)
- `getTripDetails`: `GET /{dialect}/api/where/trip-details` (stop times of a trip)
- `getVehicleForTrip`: `GET /{dialect}/api/where/vehicle-for-trip` (vehicles for given trips)
- `getVehiclesForLocation`: `GET /{dialect}/api/where/vehicles-for-location` (vehicles near a point)
- `getVehiclesForRoute`: `GET /{dialect}/api/where/vehicles-for-route` (vehicles on given routes)
- `getVehiclesForStop`: `GET /{dialect}/api/where/vehicles-for-stop` (vehicles serving a stop)

## Tips

- Coordinates are plain numbers: `lat` between -90 and 90, `lon` between -180 and 180.
- Search either with a bounding box (`lat`, `lon`, `latSpan`, `lonSpan`) or with `lat`, `lon` and `radius` in metres.
- The conditional endpoints (`getTicketingData`, `getTripDetails`, `getVehicleForTrip`, `getVehiclesForLocation`, `getVehiclesForRoute`, `getVehiclesForStop`) accept `ifModifiedSince` (Unix seconds) or `ifModifiedSinceHeader` (an `If-Modified-Since` date string). A `304` answer means nothing has changed.
- The client retries `429`, `502`, `503` and `504` responses; other failures throw `ApiError` with `status` and `body`. The API key is never included in an error message.

## Verify

Run `bun test` inside `packages/apisguru-apis-bkk.hu-1.0.1-openapi/`.
