---
name: apisguru-apis-googleapis-com-cloudtrace-v2beta1-openapi
description: Call the Cloud Trace API API (version v2beta1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudtrace-v2beta1-openapi. Use when a task mentions Cloud Trace API or operations such as cloudtrace.projects.traceSinks.get, cloudtrace.projects.traceSinks.delete, cloudtrace.projects.traceSinks.patch.
---

# Cloud Trace API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Trace API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudtrace-v2beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudtrace-v2beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudtrace.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (5)

- `cloudtrace.projects.traceSinks.get` — `GET /v2beta1/{name}`: Get a trace sink by name under the parent resource (GCP project).
- `cloudtrace.projects.traceSinks.delete` — `DELETE /v2beta1/{name}`: Deletes a sink.
- `cloudtrace.projects.traceSinks.patch` — `PATCH /v2beta1/{name}`: Updates a sink.
- `cloudtrace.projects.traceSinks.list` — `GET /v2beta1/{parent}/traceSinks`: List all sinks for the parent resource (GCP project).
- `cloudtrace.projects.traceSinks.create` — `POST /v2beta1/{parent}/traceSinks`: Creates a sink that exports trace spans to a destination.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudtrace-v2beta1-openapi/`.
