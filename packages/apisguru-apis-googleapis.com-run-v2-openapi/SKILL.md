---
name: apisguru-apis-googleapis-com-run-v2-openapi
description: Call the Cloud Run Admin API API (version v2, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-run-v2-openapi. Use when a task mentions Cloud Run Admin API or operations such as run.projects.locations.services.revisions.get, run.projects.locations.services.revisions.delete, run.projects.locations.services.patch.
---

# Cloud Run Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Run Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-run-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-run-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://run.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `run.projects.locations.services.revisions.get` — `GET /v2/{name}`: Gets information about a Revision.
- `run.projects.locations.services.revisions.delete` — `DELETE /v2/{name}`: Deletes a Revision.
- `run.projects.locations.services.patch` — `PATCH /v2/{name}`: Updates a Service.
- `run.projects.locations.operations.list` — `GET /v2/{name}/operations`: Lists operations that match the specified filter in the request.
- `run.projects.locations.jobs.executions.cancel` — `POST /v2/{name}:cancel`: Cancels an Execution.
- `run.projects.locations.jobs.run` — `POST /v2/{name}:run`: Triggers creation of a new Execution of this Job.
- `run.projects.locations.operations.wait` — `POST /v2/{name}:wait`: Waits until the specified long-running operation is done or reaches at most a specified timeout…
- `run.projects.locations.jobs.executions.list` — `GET /v2/{parent}/executions`: Lists Executions from a Job.
- `run.projects.locations.jobs.list` — `GET /v2/{parent}/jobs`: Lists Jobs.
- `run.projects.locations.jobs.create` — `POST /v2/{parent}/jobs`: Creates a Job.
- `run.projects.locations.services.revisions.list` — `GET /v2/{parent}/revisions`: Lists Revisions from a given Service, or from a given location.
- `run.projects.locations.services.list` — `GET /v2/{parent}/services`: Lists Services.
- `run.projects.locations.services.create` — `POST /v2/{parent}/services`: Creates a new Service in a given project and location.
- `run.projects.locations.jobs.executions.tasks.list` — `GET /v2/{parent}/tasks`: Lists Tasks from an Execution of a Job.
- `run.projects.locations.services.getIamPolicy` — `GET /v2/{resource}:getIamPolicy`: Gets the IAM Access Control policy currently in effect for the given Cloud Run Service.
- `run.projects.locations.services.setIamPolicy` — `POST /v2/{resource}:setIamPolicy`: Sets the IAM Access control policy for the specified Service.
- `run.projects.locations.services.testIamPermissions` — `POST /v2/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified Project.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-run-v2-openapi/`.
