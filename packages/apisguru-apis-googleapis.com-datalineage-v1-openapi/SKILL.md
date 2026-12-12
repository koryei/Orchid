---
name: apisguru-apis-googleapis-com-datalineage-v1-openapi
description: Call the Data Lineage API API (version v1, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datalineage-v1-openapi. Use when a task mentions Data Lineage API or operations such as datalineage.projects.locations.processes.runs.lineageEvents.get, datalineage.projects.locations.processes.runs.lineageEvents.delete, datalineage.projects.locations.processes.runs.patch.
---

# Data Lineage API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Data Lineage API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datalineage-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datalineage-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datalineage.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (13)

- `datalineage.projects.locations.processes.runs.lineageEvents.get` — `GET /v1/{name}`: Gets details of a specified lineage event.
- `datalineage.projects.locations.processes.runs.lineageEvents.delete` — `DELETE /v1/{name}`: Deletes the lineage event with the specified name.
- `datalineage.projects.locations.processes.runs.patch` — `PATCH /v1/{name}`: Updates a run.
- `datalineage.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datalineage.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `datalineage.projects.locations.processes.runs.lineageEvents.list` — `GET /v1/{parent}/lineageEvents`: Lists lineage events in the given project and location.
- `datalineage.projects.locations.processes.runs.lineageEvents.create` — `POST /v1/{parent}/lineageEvents`: Creates a new lineage event.
- `datalineage.projects.locations.processes.list` — `GET /v1/{parent}/processes`: List processes in the given project and location.
- `datalineage.projects.locations.processes.create` — `POST /v1/{parent}/processes`: Creates a new process.
- `datalineage.projects.locations.processes.runs.list` — `GET /v1/{parent}/runs`: Lists runs in the given project and location.
- `datalineage.projects.locations.processes.runs.create` — `POST /v1/{parent}/runs`: Creates a new run.
- `datalineage.projects.locations.batchSearchLinkProcesses` — `POST /v1/{parent}:batchSearchLinkProcesses`: Retrieve information about LineageProcesses associated with specific links.
- `datalineage.projects.locations.searchLinks` — `POST /v1/{parent}:searchLinks`: Retrieve a list of links connected to a specific asset.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datalineage-v1-openapi/`.
