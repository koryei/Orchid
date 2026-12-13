---
name: apisguru-apis-googleapis-com-genomics-v2alpha1-openapi
description: Call the Genomics API API (version v2alpha1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-genomics-v2alpha1-openapi. Use when a task mentions Genomics API or operations such as genomics.pipelines.run, genomics.workers.checkIn, genomics.projects.workers.checkIn.
---

# Genomics API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Genomics API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-genomics-v2alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-genomics-v2alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://genomics.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `genomics.pipelines.run` — `POST /v2alpha1/pipelines:run`: Runs a pipeline.
- `genomics.workers.checkIn` — `POST /v2alpha1/workers/{id}:checkIn`: The worker uses this method to retrieve the assigned operation and provide periodic status updates.
- `genomics.projects.workers.checkIn` — `POST /v2alpha1/{id}:checkIn`: The worker uses this method to retrieve the assigned operation and provide periodic status updates.
- `genomics.projects.operations.list` — `GET /v2alpha1/{name}`: Lists operations that match the specified filter in the request.
- `genomics.projects.operations.cancel` — `POST /v2alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-genomics-v2alpha1-openapi/`.
