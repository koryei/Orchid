---
name: apisguru-apis-departureboard-io-2-0-openapi
description: Call the departureboard.io API API (version 2.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-departureboard.io-2.0-openapi. Use when a task mentions departureboard.io API or operations such as getArrivalsAndDeparturesByCRS, getArrivalsByCRS, getDeparturesByCRS.
---

# departureboard.io API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the departureboard.io API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-departureboard.io-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-departureboard.io-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.departureboard.io/api/v2.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `getArrivalsAndDeparturesByCRS` — `GET /getArrivalsAndDeparturesByCRS/{CRS}`: getArrivalsAndDeparturesByCRS is used to get a list of services arriving to and departing from a…
- `getArrivalsByCRS` — `GET /getArrivalsByCRS/{CRS}`: getArrivalsByCRS is used to get a list of services arriving to a UK train station by the CRS…
- `getDeparturesByCRS` — `GET /getDeparturesByCRS/{CRS}`: getDeparturesByCRS is used to get a list of services departing from a UK train station by the CRS…
- `getFastestDeparturesByCRS` — `GET /getFastestDeparturesByCRS/{CRS}`: getFastestDeparturesByCRS is used to get the fastest next service running between two stations…
- `getNextDeparturesByCRS` — `GET /getNextDeparturesByCRS/{CRS}`: getNextDeparturesByCRS is used to get the next service running between two stations. Multiple…
- `getServiceDetailsByID` — `GET /getServiceDetailsByID/{serviceID}`: getServiceDetailsByID is used to get information on a service, by the Service ID. This will…

## Verify

Run `bun test` inside `packages/apisguru-apis-departureboard.io-2.0-openapi/`.
