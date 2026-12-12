---
name: apisguru-apis-lyft-com-1-0-0-swagger
description: Call the Lyft API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lyft.com-1.0.0-swagger. Use when a task mentions Lyft or operations such as GetCost, GetDrivers, GetETA.
---

# Lyft

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Lyft API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lyft.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-lyft.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.lyft.com/v1`.
4. Authentication: OAuth 2.0 (`ClientAuthentication`), OAuth 2.0 (`UserAuthentication`).

## Operations (16)

- `GetCost` — `GET /cost`: Cost estimates
- `GetDrivers` — `GET /drivers`: Available drivers nearby
- `GetETA` — `GET /eta`: Pickup ETAs
- `GetProfile` — `GET /profile`: The user's general info
- `GetRides` — `GET /rides`: List rides
- `NewRide` — `POST /rides`: Request a Lyft
- `GetRide` — `GET /rides/{id}`: Get the ride detail of a given ride ID
- `CancelRide` — `POST /rides/{id}/cancel`: Cancel a ongoing requested ride
- `SetRideDestination` — `PUT /rides/{id}/destination`: Update the destination of the ride
- `SetRideRating` — `PUT /rides/{id}/rating`: Add the passenger's rating, feedback, and tip
- `GetRideReceipt` — `GET /rides/{id}/receipt`: Get the receipt of the rides.
- `GetRideTypes` — `GET /ridetypes`: Types of rides
- `SetPrimeTime` — `PUT /sandbox/primetime`: Preset Prime Time percentage
- `SetRideStatus` — `PUT /sandbox/rides/{id}`: Propagate ride through ride status
- `SetRideTypes` — `PUT /sandbox/ridetypes`: Preset types of rides for sandbox
- `SetRideTypeAvailability` — `PUT /sandbox/ridetypes/{ride_type}`: Driver availability for processing ride request

## Verify

Run `bun test` inside `packages/apisguru-apis-lyft.com-1.0.0-swagger/`.
