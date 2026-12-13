---
name: apisguru-apis-googleapis-com-run-v1-openapi
description: Call the Cloud Run Admin API API (version v1, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-run-v1-openapi. Use when a task mentions Cloud Run Admin API or operations such as run.namespaces.domainmappings.get, run.namespaces.domainmappings.delete, run.namespaces.authorizeddomains.list.
---

# Cloud Run Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Run Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-run-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-run-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://run.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 39 shown)

- `run.namespaces.domainmappings.get` — `GET /apis/domains.cloudrun.com/v1/{name}`: Get information about a domain mapping.
- `run.namespaces.domainmappings.delete` — `DELETE /apis/domains.cloudrun.com/v1/{name}`: Delete a domain mapping.
- `run.namespaces.authorizeddomains.list` — `GET /apis/domains.cloudrun.com/v1/{parent}/authorizeddomains`: List authorized domains.
- `run.namespaces.domainmappings.list` — `GET /apis/domains.cloudrun.com/v1/{parent}/domainmappings`: List all domain mappings.
- `run.namespaces.domainmappings.create` — `POST /apis/domains.cloudrun.com/v1/{parent}/domainmappings`: Create a new domain mapping.
- `run.namespaces.tasks.get` — `GET /apis/run.googleapis.com/v1/{name}`: Get information about a task.
- `run.namespaces.jobs.replaceJob` — `PUT /apis/run.googleapis.com/v1/{name}`: Replace a job.
- `run.namespaces.jobs.delete` — `DELETE /apis/run.googleapis.com/v1/{name}`: Delete a job.
- `run.namespaces.executions.cancel` — `POST /apis/run.googleapis.com/v1/{name}:cancel`: Cancel an execution.
- `run.namespaces.jobs.run` — `POST /apis/run.googleapis.com/v1/{name}:run`: Trigger creation of a new execution of this job.
- `run.namespaces.executions.list` — `GET /apis/run.googleapis.com/v1/{parent}/executions`: List executions.
- `run.namespaces.jobs.list` — `GET /apis/run.googleapis.com/v1/{parent}/jobs`: List jobs.
- `run.namespaces.jobs.create` — `POST /apis/run.googleapis.com/v1/{parent}/jobs`: Create a job.
- `run.namespaces.tasks.list` — `GET /apis/run.googleapis.com/v1/{parent}/tasks`: List tasks.
- `run.namespaces.services.get` — `GET /apis/serving.knative.dev/v1/{name}`: Gets information about a service.
- `run.namespaces.services.replaceService` — `PUT /apis/serving.knative.dev/v1/{name}`: Replaces a service.
- `run.namespaces.services.delete` — `DELETE /apis/serving.knative.dev/v1/{name}`: Deletes the provided service.
- `run.namespaces.configurations.list` — `GET /apis/serving.knative.dev/v1/{parent}/configurations`: List configurations.
- `run.namespaces.revisions.list` — `GET /apis/serving.knative.dev/v1/{parent}/revisions`: List revisions.
- `run.namespaces.routes.list` — `GET /apis/serving.knative.dev/v1/{parent}/routes`: List routes.
- `run.namespaces.services.list` — `GET /apis/serving.knative.dev/v1/{parent}/services`: Lists services for the given project and region.
- `run.namespaces.services.create` — `POST /apis/serving.knative.dev/v1/{parent}/services`: Creates a new Service.
- `run.projects.locations.services.get` — `GET /v1/{name}`: Gets information about a service.
- `run.projects.locations.services.replaceService` — `PUT /v1/{name}`: Replaces a service.
- `run.projects.locations.services.delete` — `DELETE /v1/{name}`: Deletes the provided service.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-run-v1-openapi/`.
