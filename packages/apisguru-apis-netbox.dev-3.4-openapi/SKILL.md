---
name: apisguru-apis-netbox-dev-3-4-openapi
description: Call the NetBox API API (version 3.4, 844 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-netbox.dev-3.4-openapi. Use when a task mentions NetBox API or operations such as circuitscircuit-terminationslist, circuitscircuit-terminationsbulkupdate, circuitscircuit-terminationscreate.
---

# NetBox API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetBox API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-netbox.dev-3.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-netbox.dev-3.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://demo.netbox.dev/api`.
4. Authentication: API key (`Bearer`).

## Operations (25 of 844 shown)

- `circuitscircuit-terminationslist` — `GET /circuits/circuit-terminations/`
- `circuitscircuit-terminationsbulkupdate` — `PUT /circuits/circuit-terminations/`
- `circuitscircuit-terminationscreate` — `POST /circuits/circuit-terminations/`
- `circuitscircuit-terminationsbulkdelete` — `DELETE /circuits/circuit-terminations/`
- `circuitscircuit-terminationsbulkpartialupdate` — `PATCH /circuits/circuit-terminations/`
- `circuitscircuit-terminationsread` — `GET /circuits/circuit-terminations/{id}/`
- `circuitscircuit-terminationsupdate` — `PUT /circuits/circuit-terminations/{id}/`
- `circuitscircuit-terminationsdelete` — `DELETE /circuits/circuit-terminations/{id}/`
- `circuitscircuit-terminationspartialupdate` — `PATCH /circuits/circuit-terminations/{id}/`
- `circuitscircuit-terminationspaths` — `GET /circuits/circuit-terminations/{id}/paths/`: Return all CablePaths which traverse a given pass-through port.
- `circuitscircuit-typeslist` — `GET /circuits/circuit-types/`
- `circuitscircuit-typesbulkupdate` — `PUT /circuits/circuit-types/`
- `circuitscircuit-typescreate` — `POST /circuits/circuit-types/`
- `circuitscircuit-typesbulkdelete` — `DELETE /circuits/circuit-types/`
- `circuitscircuit-typesbulkpartialupdate` — `PATCH /circuits/circuit-types/`
- `circuitscircuit-typesread` — `GET /circuits/circuit-types/{id}/`
- `circuitscircuit-typesupdate` — `PUT /circuits/circuit-types/{id}/`
- `circuitscircuit-typesdelete` — `DELETE /circuits/circuit-types/{id}/`
- `circuitscircuit-typespartialupdate` — `PATCH /circuits/circuit-types/{id}/`
- `circuitscircuitslist` — `GET /circuits/circuits/`
- `circuitscircuitsbulkupdate` — `PUT /circuits/circuits/`
- `circuitscircuitscreate` — `POST /circuits/circuits/`
- `circuitscircuitsbulkdelete` — `DELETE /circuits/circuits/`
- `circuitscircuitsbulkpartialupdate` — `PATCH /circuits/circuits/`
- `circuitscircuitsread` — `GET /circuits/circuits/{id}/`

## Verify

Run `bun test` inside `packages/apisguru-apis-netbox.dev-3.4-openapi/`.
