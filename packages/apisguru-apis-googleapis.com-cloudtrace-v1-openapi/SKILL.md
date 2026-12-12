---
name: apisguru-apis-googleapis-com-cloudtrace-v1-openapi
description: Call the Cloud Trace API API (version v1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudtrace-v1-openapi. Use when a task mentions Cloud Trace API or operations such as cloudtrace.projects.traces.list, cloudtrace.projects.patchTraces, cloudtrace.projects.traces.get.
---

# Cloud Trace API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Trace API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudtrace-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudtrace-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudtrace.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `cloudtrace.projects.traces.list` — `GET /v1/projects/{projectId}/traces`: Returns a list of traces that match the specified filter conditions.
- `cloudtrace.projects.patchTraces` — `PATCH /v1/projects/{projectId}/traces`: Sends new traces to Cloud Trace or updates existing traces.
- `cloudtrace.projects.traces.get` — `GET /v1/projects/{projectId}/traces/{traceId}`: Gets a single trace by its ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudtrace-v1-openapi/`.
