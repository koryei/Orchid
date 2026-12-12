---
name: apisguru-apis-corrently-io-2-0-0-openapi
description: Call the Corrently.io API (version 2.0.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-corrently.io-2.0.0-openapi. Use when a task mentions Corrently.io or operations such as easeeSessions, ocppSessions, omActivities.
---

# Corrently.io

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Corrently.io API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-corrently.io-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-corrently.io-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.corrently.io/v2.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 26 shown)

- `easeeSessions` — `GET /alternative/easee/lastSessions`: Returns lastSession info for all easee wallboxes (chargers) given user has access to.
- `ocppSessions` — `GET /alternative/ocpp/lastSessions`: Last Session Info
- `omActivities` — `GET /alternative/openmeter/activities`: Public shared smart meters installed in Germany and available for subservices and exploration.
- `omMeters` — `GET /alternative/openmeter/meters`: Public shared smart meters installed in Germany and available for subservices and exploration.
- `omReadings` — `GET /alternative/openmeter/readings`: Public shared smart meters installed in Germany and available for subservices and exploration.
- `gsiBesthour` — `GET /gsi/bestHour`: Get best hour (with most regional green energy) in a given timeframe.
- `gsiDispatch` — `GET /gsi/dispatch`: Dispatch (Green Energy Distribution Schedule)
- `gsiMarketdata` — `GET /gsi/marketdata`: Marketdata
- `gsiPrediction` — `GET /gsi/prediction`: Prediction
- `meteringGet` — `GET /metering/reading`: Meter Reading
- `meteringPost` — `POST /metering/reading`: Meter Reading
- `quittungComit` — `POST /quittung/commit`: Finishs a collection of data and finalizes receipt. Use this method after collecting all data via…
- `quittungCreate` — `POST /quittung/create`: Create a receipt for an energy delivery (only valid in Germany).
- `quittungPrepare` — `POST /quittung/prepare`: Allows to collect data with several requests (or a single) for a receipt.
- `quittungTSE` — `POST /quittung/tse`: Retrieve TSE (Technische Sicherheitseinrichtung) Data for a given receipt (Strom-Quittung).
- `quittungTSEData` — `POST /quittung/tsedata`: Retrieve TSE (Technische Sicherheitseinrichtung) raw data only for a given receipt (Strom-Quittung).
- `quittungTSEsignature` — `POST /quittung/tsesignature`: Retrieve TSE (Technische Sicherheitseinrichtung) Signature only for a given receipt…
- `quittungZugferd` — `GET /quittung/zugferd`: Retrieve Zugferd XML for a given receipt (Strom-Quittung).
- `stromkontoBalances` — `GET /stromkonto/balances`: Balances
- `stromkontoChoices` — `GET /stromkonto/choices`: Selectable Choices for customer
- `stromkontoLogin` — `POST /stromkonto/login`: Login (via Mail)
- `prepareTransaction` — `POST /stromkonto/prepareTransaction`: Prepare Transaction
- `stromkontoRegister` — `POST /stromkonto/register`: Register (new Stromkonto)
- `tariffcomponents` — `GET /tariff/components`: Energy Tariff price components
- `tariffSLPH0` — `GET /tariff/slph0`: Energy Tariff information

## Verify

Run `bun test` inside `packages/apisguru-apis-corrently.io-2.0.0-openapi/`.
