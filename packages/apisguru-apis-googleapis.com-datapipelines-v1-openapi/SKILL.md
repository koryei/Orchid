---
name: apisguru-apis-googleapis-com-datapipelines-v1-openapi
description: Call the Data pipelines API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datapipelines-v1-openapi. Use when a task mentions Data pipelines API or operations such as datapipelines.projects.locations.pipelines.get, datapipelines.projects.locations.pipelines.delete, datapipelines.projects.locations.pipelines.patch.
---

# Data pipelines API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Data pipelines API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datapipelines-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datapipelines-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datapipelines.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `datapipelines.projects.locations.pipelines.get` — `GET /v1/{name}`: Looks up a single pipeline.
- `datapipelines.projects.locations.pipelines.delete` — `DELETE /v1/{name}`: Deletes a pipeline.
- `datapipelines.projects.locations.pipelines.patch` — `PATCH /v1/{name}`: Updates a pipeline.
- `datapipelines.projects.locations.pipelines.run` — `POST /v1/{name}:run`: Creates a job for the specified pipeline directly.
- `datapipelines.projects.locations.pipelines.stop` — `POST /v1/{name}:stop`: Freezes pipeline execution permanently.
- `datapipelines.projects.locations.pipelines.jobs.list` — `GET /v1/{parent}/jobs`: Lists jobs for a given pipeline.
- `datapipelines.projects.locations.pipelines.list` — `GET /v1/{parent}/pipelines`: Lists pipelines.
- `datapipelines.projects.locations.pipelines.create` — `POST /v1/{parent}/pipelines`: Creates a pipeline.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datapipelines-v1-openapi/`.
