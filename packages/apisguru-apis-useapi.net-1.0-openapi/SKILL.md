---
name: apisguru-apis-useapi-net-1-0-openapi
description: Call the Midjourney REST API by useapi.net API (version 1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-useapi.net-1.0-openapi. Use when a task mentions Midjourney REST API by useapi.net or operations such as GET /account, GET /jobs, GET /jobs/.
---

# Midjourney REST API by useapi.net

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Midjourney REST API by useapi.net API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-useapi.net-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-useapi.net-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.useapi.net/v1`.
4. Authentication: HTTP Bearer (`apiToken`).

## Operations (8)

- `GET /account`: Retrieve account information
- `GET /jobs`: Get list of currently executing jobs
- `GET /jobs/`: Retrieve status and results of jobs/imagine, jobs/button, jobs/blend or jobs/describe
- `POST /jobs/blend`: Submit the Midjourney /blend command
- `POST /jobs/button`: Submit the Midjourney /imagine command
- `GET /jobs/cancel/`: Cancel execution of job created by jobs/imagine, jobs/button, jobs/blend or jobs/describe
- `POST /jobs/describe`: Submit the Midjourney /describe command
- `POST /jobs/imagine`: Submit the Midjourney /imagine command

## Verify

Run `bun test` inside `packages/apisguru-apis-useapi.net-1.0-openapi/`.
