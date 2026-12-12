---
name: apisguru-apis-edrv-io-v1-openapi
description: Call the eDRV API (version v1, 57 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-edrv.io-v1-openapi. Use when a task mentions eDRV, charge stations, charging sessions, connectors, drivers, tokens, reservations, transactions or fleet vehicles, or operations such as getChargeStations, remotestart, getTransactions, postCharge.
---

# eDRV API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about EV charging data or control on the eDRV platform and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical trigger phrases, each backed by a real operation:

- "List the charge stations" or "which stations are online?" → `getChargeStations` (`GET /v1/chargestations`, filters `online`, `location`, `organization`).
- "Create / rename / remove a charge station" → `postChargeStations`, `patchChargeStation`, `deleteChargeStation`.
- "Which connectors does this station have?" → `getChargeStationConnectors` (`GET /v1/chargestations/{id}/connectors`).
- "Start a charging session remotely" / "stop this session" → `remotestart`, `remotestop`.
- "Reserve a connector" / "cancel that reservation" → `reserve`, `cancelreservation`, `updatereservation`.
- "Unlock the connector" / "reset the station" → `unlockconnector`, `reset`.
- "Set a smart charging schedule" / "delete the schedule" → `setchargingschedule`, `deletechargingschedule`.
- "Read or change the station's config variables" → `getVariables`, `patchChargeStationVariable`.
- "Show the transactions" / "what did this transaction cost?" → `getTransactions`, `getTransaction`, `getTransactionCost`.
- "Register a driver or a token" → `postDrivers`, `postTokens`, `patchToken`, `deleteToken`.
- "Where is this vehicle, how full is its battery, what is its odometer?" → `getVehicleLocation`, `getVehicleBattery`, `getVehicleOdometer`.
- "Start or stop charging a vehicle" → `postCharge` (`POST /v1/vehicles/{id}/charge`, body `{ action: "START" | "STOP" }`).
- "Open a realtime feed" → `getRealtime` (`GET /v1/realtime`, sends the JWT in the `sec-websocket-protocol` header).

Do not use it for APIs other than eDRV, and do not expect it to hold credentials: you supply the OAuth 2.0 bearer token.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-edrv.io-v1-openapi/src/client.ts`. Create one with `new EdrvClient({ token })` or `new EdrvClient({ getToken })`, then call methods such as `client.getChargeStations({ online: true })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-edrv.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `MCP_TOOLS_BY_NAME` looks one up and `callMcpTool(name, args, client)` runs it.
3. Base URL: `https://api.edrv.io` (the OpenAPI document declares `//api.edrv.io`). Override it with the `baseUrl` option.
4. Authentication: OAuth 2.0 (`oauth2`, implicit flow, authorize at `https://auth.edrv.io/authorize`). Send the token as a bearer token; the client does this for you.
5. Path parameters are positional strings (`client.getDriver("drv-1")`); a trailing object is the query on `GET` and the JSON body otherwise.

## Operations (57)

- `getChargeStations` — `GET /v1/chargestations`: List all Chargestations
- `postChargeStations` — `POST /v1/chargestations`: Create a new charge station
- `deleteChargeStation` — `DELETE /v1/chargestations/{id}`: Use to delete a charge station
- `getChargeStation` — `GET /v1/chargestations/{id}`: Get a single charge station's data
- `patchChargeStation` — `PATCH /v1/chargestations/{id}`: Update a charge station's data
- `getChargeStationConnectors` — `GET /v1/chargestations/{id}/connectors`: List connectors for a chargestation
- `getCommands` — `GET /v1/commands`: Get Commands data
- `cancelreservation` — `POST /v1/commands/cancelreservation`: Use to request a delete an existing reservation.
- `deletechargingschedule` — `DELETE /v1/commands/chargingschedule`: Delete a smart charging schedule
- `setchargingschedule` — `POST /v1/commands/chargingschedule`: Set one of charging power or current of a specific chargestation connector
- `remotestart` — `POST /v1/commands/remotestart`: Use to request a remote start command.
- `remotestop` — `POST /v1/commands/remotestop`: Use to request a remote stop command.
- `reserve` — `POST /v1/commands/reserve`: Use to request a reserve command.
- `reset` — `POST /v1/commands/reset`: Use to request a reset command.
- `unlockconnector` — `POST /v1/commands/unlockconnector`: Use to request an unlock command for a connector.
- `getVariables` — `GET /v1/commands/{id}/variables`: Get a charge station's config variables
- `patchChargeStationVariable` — `PATCH /v1/commands/{id}/variables`: Update config variables for a chargestation
- `getConfigurations` — `GET /v1/configurations`: Get Configurations data
- `postConfigurations` — `POST /v1/configurations`: Create connector with parameters
- `getConfiguration` — `GET /v1/configurations/{id}`: Get one Configuration data
- `getConnectors` — `GET /v1/connectors`: List connectors
- `postConnectors` — `POST /v1/connectors`: Create a new connector
- `deleteConnector` — `DELETE /v1/connectors/{id}`: Delete a connector
- `getConnector` — `GET /v1/connectors/{id}`: Get a connector
- `patchConnector` — `PATCH /v1/connectors/{id}`: Update a connector's data
- `getDrivers` — `GET /v1/drivers`: List all drivers
- `postDrivers` — `POST /v1/drivers`: Create a new driver
- `deleteDriver` — `DELETE /v1/drivers/{id}`: Delete a driver
- `getDriver` — `GET /v1/drivers/{id}`: Get a driver's data
- `patchDriver` — `PATCH /v1/drivers/{id}`: Update a driver's data
- `deleteLocation` — `DELETE /v1/location/{id}`: Delete a location
- `getLocation` — `GET /v1/location/{id}`: Get a location's data
- `patchLocation` — `PATCH /v1/location/{id}`: Update a location's data
- `getLocations` — `GET /v1/locations`: Get Locations data
- `postLocations` — `POST /v1/locations`: Create a new location
- `getOrganizations` — `GET /v1/organizations`: Get an array of all Organizations
- `getOrganization` — `GET /v1/organizations/{id}`: Get one organization's data by id
- `patchOrganization` — `PATCH /v1/organizations/{id}`: Update an organization's data
- `getRealtime` — `GET /v1/realtime`: Use to request a Websockets handshake
- `getReservations` — `GET /v1/reservations`: Get Reservations data
- `getReservation` — `GET /v1/reservations/{id}`: Get one reservation data
- `updatereservation` — `PATCH /v1/reservations/{id}`: Use to request a update an existing reservation.
- `getTokens` — `GET /v1/tokens`: List tokens
- `postTokens` — `POST /v1/tokens`: Create a new token
- `deleteToken` — `DELETE /v1/tokens/{id}`: Use to delete a token
- `getToken` — `GET /v1/tokens/{id}`: Get a single token's data
- `patchToken` — `PATCH /v1/tokens/{id}`: Update a token
- `getTransactions` — `GET /v1/transactions`: Get a list of transactions
- `getTransaction` — `GET /v1/transactions/{id}`: Get a specific transaction
- `getTransactionCost` — `GET /v1/transactions/{id}/cost`: Get a specific transaction's cost
- `getVehicles` — `GET /v1/vehicles`: List all vehicles
- `getVehicle` — `GET /v1/vehicles/{id}`: Get a vehicle's data
- `getVehicleBattery` — `GET /v1/vehicles/{id}/battery`: Get a vehicle's battery
- `getVehicleCharge` — `GET /v1/vehicles/{id}/charge`: Get a vehicle's charge
- `postCharge` — `POST /v1/vehicles/{id}/charge`: Change charge
- `getVehicleLocation` — `GET /v1/vehicles/{id}/location`: Get a vehicle's location
- `getVehicleOdometer` — `GET /v1/vehicles/{id}/odometer`: Get a vehicle's odometer

## Verify

Run `bun test` inside `packages/apisguru-apis-edrv.io-v1-openapi/`.
