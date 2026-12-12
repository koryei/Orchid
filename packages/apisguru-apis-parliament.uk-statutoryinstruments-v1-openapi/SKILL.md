---
name: apisguru-apis-parliament-uk-statutoryinstruments-v1-openapi
description: Call the Statutory Instruments API API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-parliament.uk-statutoryinstruments-v1-openapi. Use when a task mentions Statutory Instruments API or operations such as GetBusinessItemById, GetLayingBodies, GetProceduresV1.
---

# Statutory Instruments API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Statutory Instruments API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-parliament.uk-statutoryinstruments-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-parliament.uk-statutoryinstruments-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `GetBusinessItemById` — `GET /api/v1/BusinessItem/{id}`: Returns business item by ID.
- `GetLayingBodies` — `GET /api/v1/LayingBody`: Returns all laying bodies.
- `GetProceduresV1` — `GET /api/v1/Procedure`: Returns all procedures.
- `GetProceduresByIdV1` — `GET /api/v1/Procedure/{id}`: Returns procedure by ID.
- `GetProposedNegativeStatutoryInstruments` — `GET /api/v1/ProposedNegativeStatutoryInstrument`: Returns a list of proposed negative statutory instruments.
- `GetProposedNegativeStatutoryInstrumentById` — `GET /api/v1/ProposedNegativeStatutoryInstrument/{id}`: Returns proposed negative statutory instrument by ID.
- `GetBusinessItemsByProposedNegativeStatutoryInstrumentId` — `GET /api/v1/ProposedNegativeStatutoryInstrument/{id}/BusinessItems`: Returns business items belonging to a proposed negative statutory instrument.
- `GetStatutoryInstruments` — `GET /api/v1/StatutoryInstrument`: Returns a list of statutory instruments.
- `GetStatutoryInstrumentById` — `GET /api/v1/StatutoryInstrument/{id}`: Returns a statutory instrument by ID.
- `GetBusinessItemsByStatutoryInstrumentId` — `GET /api/v1/StatutoryInstrument/{id}/BusinessItems`: Returns business items belonging to statutory instrument with ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-parliament.uk-statutoryinstruments-v1-openapi/`.
