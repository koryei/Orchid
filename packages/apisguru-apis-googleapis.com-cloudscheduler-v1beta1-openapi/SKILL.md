---
name: apisguru-apis-googleapis-com-cloudscheduler-v1beta1-openapi
description: Call the Cloud Scheduler API API (version v1beta1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudscheduler-v1beta1-openapi. Use when a task mentions Cloud Scheduler API or operations such as cloudscheduler.projects.locations.jobs.get, cloudscheduler.projects.locations.jobs.delete, cloudscheduler.projects.locations.jobs.patch.
---

# Cloud Scheduler API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Scheduler API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudscheduler-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudscheduler-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudscheduler.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `cloudscheduler.projects.locations.jobs.get` — `GET /v1beta1/{name}`: Gets a job.
- `cloudscheduler.projects.locations.jobs.delete` — `DELETE /v1beta1/{name}`: Deletes a job.
- `cloudscheduler.projects.locations.jobs.patch` — `PATCH /v1beta1/{name}`: Updates a job.
- `cloudscheduler.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `cloudscheduler.projects.locations.jobs.pause` — `POST /v1beta1/{name}:pause`: Pauses a job.
- `cloudscheduler.projects.locations.jobs.resume` — `POST /v1beta1/{name}:resume`: Resume a job.
- `cloudscheduler.projects.locations.jobs.run` — `POST /v1beta1/{name}:run`: Forces a job to run now.
- `cloudscheduler.projects.locations.jobs.list` — `GET /v1beta1/{parent}/jobs`: Lists jobs.
- `cloudscheduler.projects.locations.jobs.create` — `POST /v1beta1/{parent}/jobs`: Creates a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudscheduler-v1beta1-openapi/`.
