---
name: apisguru-apis-googleapis-com-cloudtrace-v2-openapi
description: Call the Cloud Trace API API (version v2, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudtrace-v2-openapi. Use when a task mentions Cloud Trace API or operations such as cloudtrace.projects.traces.spans.createSpan, cloudtrace.projects.traces.batchWrite.
---

# Cloud Trace API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Trace API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudtrace-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudtrace-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudtrace.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (2)

- `cloudtrace.projects.traces.spans.createSpan` — `POST /v2/{name}`: Creates a new span.
- `cloudtrace.projects.traces.batchWrite` — `POST /v2/{name}/traces:batchWrite`: Batch writes new spans to new or existing traces.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudtrace-v2-openapi/`.
