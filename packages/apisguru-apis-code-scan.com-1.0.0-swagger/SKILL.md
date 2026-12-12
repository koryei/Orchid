---
name: apisguru-apis-code-scan-com-1-0-0-swagger
description: Call the CodeScan API API (version 1.0.0, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-code-scan.com-1.0.0-swagger. Use when a task mentions CodeScan API or operations such as GET /job, POST /job.
---

# CodeScan API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CodeScan API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-code-scan.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-code-scan.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.code-scan.com/api`.
4. Authentication: HTTP Basic (`codescanauth`).

## Operations (2)

- `GET /job`: Get the status of a job
- `POST /job`: Queues a job

## Verify

Run `bun test` inside `packages/apisguru-apis-code-scan.com-1.0.0-swagger/`.
