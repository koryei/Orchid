---
name: apisguru-apis-obono-at-1-4-0-0-openapi
description: Call the obono RKSV API API (version 1.4.0.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-obono.at-1.4.0.0-openapi. Use when a task mentions obono RKSV API or operations such as GET /auth, GET /belege/{belegUuid}, GET /export/csv/registrierkassen/{registrierkasseUuid}/belege.
---

# obono RKSV API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the obono RKSV API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-obono.at-1.4.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-obono.at-1.4.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: HTTP Basic (`basicAuth`), API key (`jwt`).

## Operations (18)

- `GET /auth`: Request a JWT access token using your obono username and password.
- `GET /belege/{belegUuid}`: Retrieves a particular Beleg from the "Datenerfassungsprotokoll".
- `GET /export/csv/registrierkassen/{registrierkasseUuid}/belege`
- `GET /export/dep131/registrierkassen/{registrierkasseUuid}/belege`
- `GET /export/dep7/registrierkassen/{registrierkasseUuid}/belege`
- `GET /export/gobd/registrierkassen/{registrierkasseUuid}`
- `GET /export/html/belege/{belegUuid}`
- `GET /export/pdf/belege/{belegUuid}`
- `GET /export/qr/belege/{belegUuid}`
- `GET /export/thermal-print/belege/{belegUuid}`
- `GET /export/xls/registrierkassen/{registrierkasseUuid}/belege`
- `getRegistrierkasse` — `GET /registrierkassen/{registrierkasseUuid}`: Returns information about a particular Registrierkasse.
- `createAbschluss` — `POST /registrierkassen/{registrierkasseUuid}/abschluss`: Generates an Abschlussbeleg.
- `getBelege` — `GET /registrierkassen/{registrierkasseUuid}/belege`: Retrieves the Beleg collection from the "Datenerfassungsprotokoll".
- `getBeleg` — `GET /registrierkassen/{registrierkasseUuid}/belege/{belegUuid}`: Retrieves a particular Beleg from the "Datenerfassungsprotokoll".
- `addBeleg` — `PUT /registrierkassen/{registrierkasseUuid}/belege/{belegUuid}`: Signs a receipt and stores it in the "Datenerfassungsprotokoll".
- `getDEP` — `GET /registrierkassen/{registrierkasseUuid}/dep`: Generates a DEP file.
- `getMonatsbelege` — `GET /registrierkassen/{registrierkasseUuid}/monatsbelege`: Returns a list of Monatsbelege.

## Verify

Run `bun test` inside `packages/apisguru-apis-obono.at-1.4.0.0-openapi/`.
