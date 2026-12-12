---
name: apisguru-apis-edrv-io-v1-openapi
description: Call the eDRV API API (version v1, 57 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-edrv.io-v1-openapi. Use when a task mentions eDRV API or operations such as getChargeStations, postChargeStations, getChargeStation.
---

# eDRV API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eDRV API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-edrv.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-edrv.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//api.edrv.io`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 57 shown)

- `getChargeStations` — `GET /v1/chargestations`: List all Chargestations
- `postChargeStations` — `POST /v1/chargestations`: Create a new charge station
- `getChargeStation` — `GET /v1/chargestations/{id}`: Get a single charge station's data
- `deleteChargeStation` — `DELETE /v1/chargestations/{id}`: Use to delete a charge station
- `patchChargeStation` — `PATCH /v1/chargestations/{id}`: Update a charge station's data
- `getChargeStationConnectors` — `GET /v1/chargestations/{id}/connectors`: List connectors for a chargestation
- `getCommands` — `GET /v1/commands`: Get Commands data
- `cancelreservation` — `POST /v1/commands/cancelreservation`: Use to request a delete an existing reservation.
- `setchargingschedule` — `POST /v1/commands/chargingschedule`: Set one of charging power or current of a specific chargestation connector
- `deletechargingschedule` — `DELETE /v1/commands/chargingschedule`: Delete a smart charging schedule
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
- `getConnector` — `GET /v1/connectors/{id}`: Get a connector
- `deleteConnector` — `DELETE /v1/connectors/{id}`: Delete a connector
- `patchConnector` — `PATCH /v1/connectors/{id}`: Update a connector's data

## Verify

Run `bun test` inside `packages/apisguru-apis-edrv.io-v1-openapi/`.
