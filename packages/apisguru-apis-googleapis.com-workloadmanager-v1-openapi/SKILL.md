---
name: apisguru-apis-googleapis-com-workloadmanager-v1-openapi
description: Call the Workload Manager API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-workloadmanager-v1-openapi. Use when a task mentions Workload Manager API or operations such as workloadmanager.projects.locations.insights.writeInsight, workloadmanager.projects.locations.workloadProfiles.get, workloadmanager.projects.locations.operations.delete.
---

# Workload Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Workload Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-workloadmanager-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-workloadmanager-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://workloadmanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `workloadmanager.projects.locations.insights.writeInsight` — `POST /v1/{location}/insights:writeInsight`: Write the data insights to workload manager data warehouse.
- `workloadmanager.projects.locations.workloadProfiles.get` — `GET /v1/{name}`: Gets details of a single workload.
- `workloadmanager.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `workloadmanager.projects.locations.evaluations.executions.run` — `POST /v1/{name}/executions:run`: Creates a new Execution in a given project and location.
- `workloadmanager.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `workloadmanager.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `workloadmanager.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `workloadmanager.projects.locations.evaluations.list` — `GET /v1/{parent}/evaluations`: Lists Evaluations in a given project and location.
- `workloadmanager.projects.locations.evaluations.create` — `POST /v1/{parent}/evaluations`: Creates a new Evaluation in a given project and location.
- `workloadmanager.projects.locations.evaluations.executions.list` — `GET /v1/{parent}/executions`: Lists Executions in a given project and location.
- `workloadmanager.projects.locations.evaluations.executions.results.list` — `GET /v1/{parent}/results`: List the running result of a single Execution.
- `workloadmanager.projects.locations.rules.list` — `GET /v1/{parent}/rules`: Lists rules in a given project.
- `workloadmanager.projects.locations.evaluations.executions.scannedResources.list` — `GET /v1/{parent}/scannedResources`: List all scanned resources for a single Execution.
- `workloadmanager.projects.locations.workloadProfiles.list` — `GET /v1/{parent}/workloadProfiles`: List workloads

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-workloadmanager-v1-openapi/`.
