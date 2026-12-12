---
name: apisguru-apis-netboxdemo-com-2-4-openapi
description: Call the NetBox API API (version 2.4, 357 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-netboxdemo.com-2.4-openapi. Use when a task mentions NetBox API or operations such as circuitschoiceslist, circuitschoicesread, circuitscircuit-terminationslist.
---

# NetBox API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetBox API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-netboxdemo.com-2.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-netboxdemo.com-2.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://netboxdemo.com/api`.
4. Authentication: API key (`Bearer`).

## Operations (25 of 357 shown)

- `circuitschoiceslist` — `GET /circuits/_choices/`
- `circuitschoicesread` — `GET /circuits/_choices/{id}/`
- `circuitscircuit-terminationslist` — `GET /circuits/circuit-terminations/`
- `circuitscircuit-terminationscreate` — `POST /circuits/circuit-terminations/`
- `circuitscircuit-terminationsread` — `GET /circuits/circuit-terminations/{id}/`
- `circuitscircuit-terminationsupdate` — `PUT /circuits/circuit-terminations/{id}/`
- `circuitscircuit-terminationsdelete` — `DELETE /circuits/circuit-terminations/{id}/`
- `circuitscircuit-terminationspartialupdate` — `PATCH /circuits/circuit-terminations/{id}/`
- `circuitscircuit-typeslist` — `GET /circuits/circuit-types/`
- `circuitscircuit-typescreate` — `POST /circuits/circuit-types/`
- `circuitscircuit-typesread` — `GET /circuits/circuit-types/{id}/`
- `circuitscircuit-typesupdate` — `PUT /circuits/circuit-types/{id}/`
- `circuitscircuit-typesdelete` — `DELETE /circuits/circuit-types/{id}/`
- `circuitscircuit-typespartialupdate` — `PATCH /circuits/circuit-types/{id}/`
- `circuitscircuitslist` — `GET /circuits/circuits/`
- `circuitscircuitscreate` — `POST /circuits/circuits/`
- `circuitscircuitsread` — `GET /circuits/circuits/{id}/`
- `circuitscircuitsupdate` — `PUT /circuits/circuits/{id}/`
- `circuitscircuitsdelete` — `DELETE /circuits/circuits/{id}/`
- `circuitscircuitspartialupdate` — `PATCH /circuits/circuits/{id}/`
- `circuitsproviderslist` — `GET /circuits/providers/`
- `circuitsproviderscreate` — `POST /circuits/providers/`
- `circuitsprovidersread` — `GET /circuits/providers/{id}/`
- `circuitsprovidersupdate` — `PUT /circuits/providers/{id}/`
- `circuitsprovidersdelete` — `DELETE /circuits/providers/{id}/`

## Verify

Run `bun test` inside `packages/apisguru-apis-netboxdemo.com-2.4-openapi/`.
