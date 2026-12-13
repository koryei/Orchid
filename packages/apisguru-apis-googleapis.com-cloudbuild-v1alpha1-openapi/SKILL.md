---
name: apisguru-apis-googleapis-com-cloudbuild-v1alpha1-openapi
description: Call the Cloud Build API API (version v1alpha1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudbuild-v1alpha1-openapi. Use when a task mentions Cloud Build API or operations such as cloudbuild.projects.workerPools.get, cloudbuild.projects.workerPools.delete, cloudbuild.projects.workerPools.patch.
---

# Cloud Build API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Build API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudbuild-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudbuild-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudbuild.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `cloudbuild.projects.workerPools.get` — `GET /v1alpha1/{name}`: Returns information about a WorkerPool.
- `cloudbuild.projects.workerPools.delete` — `DELETE /v1alpha1/{name}`: Deletes a WorkerPool by its project ID and WorkerPool name.
- `cloudbuild.projects.workerPools.patch` — `PATCH /v1alpha1/{name}`: Update a WorkerPool.
- `cloudbuild.projects.locations.operations.cancel` — `POST /v1alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `cloudbuild.projects.workerPools.list` — `GET /v1alpha1/{parent}/workerPools`: List project's WorkerPools.
- `cloudbuild.projects.workerPools.create` — `POST /v1alpha1/{parent}/workerPools`: Creates a WorkerPool to run the builds, and returns the new worker pool.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudbuild-v1alpha1-openapi/`.
