---
name: apisguru-apis-cenit-io-v1-swagger
description: Call the Cenit IO - REST API Specification API (version v1, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cenit.io-v1-swagger. Use when a task mentions Cenit IO - REST API Specification or operations such as GET /setup/connection, POST /setup/connection, GET /setup/connection/{id}.
---

# Cenit IO - REST API Specification

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cenit IO - REST API Specification API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cenit.io-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cenit.io-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cenit.io/api/v1`.
4. Authentication: API key (`X-User-Access-Key`), API key (`X-User-Access-Token`).

## Operations (25 of 40 shown)

- `GET /setup/connection`: Returns a list of connections
- `POST /setup/connection`: Create or update a connection
- `GET /setup/connection/{id}`: Retrieve an existing connection
- `DELETE /setup/connection/{id}`: Delete a connection
- `GET /setup/connection_role`: Returns a list of connection roles
- `POST /setup/connection_role`: Create or update a connection role
- `GET /setup/connection_role/{id}`: Return a connection role
- `DELETE /setup/connection_role/{id}`: Delete a connection role.
- `GET /setup/data_type/`: Returns a list of data types
- `POST /setup/data_type/`: Create or update a data type
- `GET /setup/data_type/{id}`: Retrieve a data type
- `DELETE /setup/data_type/{id}`: Delete a data type
- `GET /setup/flow/`: Returns a list of flows
- `POST /setup/flow/`: Create or update a flow
- `GET /setup/flow/{id}`: Retrieve an existing flow
- `DELETE /setup/flow/{id}`: Delete a flow.
- `GET /setup/namespace/`: Returns a list of namespaces
- `POST /setup/namespace/`: Create or update a namespace
- `GET /setup/namespace/{id}`: Retrieve an existing namespace
- `DELETE /setup/namespace/{id}`: Delete a namespace
- `GET /setup/observer/`: Returns a list of events
- `POST /setup/observer/`: Create or update an event
- `GET /setup/observer/{id}`: Retrieve an existing event
- `DELETE /setup/observer/{id}`: Delete an event
- `GET /setup/scheduler/`: Returns a list of schedulers

## Verify

Run `bun test` inside `packages/apisguru-apis-cenit.io-v1-swagger/`.
