---
name: apisguru-apis-googleapis-com-batch-v1-openapi
description: Call the Batch API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-batch-v1-openapi. Use when a task mentions Batch API or operations such as batch.projects.locations.operations.get, batch.projects.locations.operations.delete, batch.projects.locations.list.
---

# Batch API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Batch API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-batch-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-batch-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://batch.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `batch.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `batch.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `batch.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `batch.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `batch.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `batch.projects.locations.jobs.list` — `GET /v1/{parent}/jobs`: List all Jobs for a project within a region.
- `batch.projects.locations.jobs.create` — `POST /v1/{parent}/jobs`: Create a Job.
- `batch.projects.locations.state.report` — `POST /v1/{parent}/state:report`: Report agent's state, e.g.
- `batch.projects.locations.jobs.taskGroups.tasks.list` — `GET /v1/{parent}/tasks`: List Tasks associated with a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-batch-v1-openapi/`.
