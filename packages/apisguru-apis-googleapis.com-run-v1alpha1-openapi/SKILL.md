---
name: apisguru-apis-googleapis-com-run-v1alpha1-openapi
description: Call the Cloud Run Admin API API (version v1alpha1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-run-v1alpha1-openapi. Use when a task mentions Cloud Run Admin API or operations such as run.namespaces.jobs.get, run.namespaces.jobs.delete, run.namespaces.jobs.list.
---

# Cloud Run Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Run Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-run-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-run-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://run.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (4)

- `run.namespaces.jobs.get` — `GET /apis/run.googleapis.com/v1alpha1/{name}`: Get information about a job.
- `run.namespaces.jobs.delete` — `DELETE /apis/run.googleapis.com/v1alpha1/{name}`: Delete a job.
- `run.namespaces.jobs.list` — `GET /apis/run.googleapis.com/v1alpha1/{parent}/jobs`: List jobs.
- `run.namespaces.jobs.create` — `POST /apis/run.googleapis.com/v1alpha1/{parent}/jobs`: Create a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-run-v1alpha1-openapi/`.
