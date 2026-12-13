---
name: apisguru-apis-exlibrisgroup-com-tasklists-1-0-openapi
description: Call the Ex Libris APIs API (version 1.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-exlibrisgroup.com-tasklists-1.0-openapi. Use when a task mentions Ex Libris APIs or operations such as get/almaws/v1/task-lists/printouts, post/almaws/v1/task-lists/printouts, get/almaws/v1/task-lists/printouts/{printoutid}.
---

# Ex Libris APIs

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ex Libris APIs API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-exlibrisgroup.com-tasklists-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-exlibrisgroup.com-tasklists-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api-eu.hosted.exlibrisgroup.com`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (10)

- `get/almaws/v1/task-lists/printouts` — `GET /almaws/v1/task-lists/printouts`: Retrieve Printouts
- `post/almaws/v1/task-lists/printouts` — `POST /almaws/v1/task-lists/printouts`: Act on Printouts
- `get/almaws/v1/task-lists/printouts/{printoutid}` — `GET /almaws/v1/task-lists/printouts/{printout_id}`: Retrieve a Printout
- `post/almaws/v1/task-lists/printouts/{printoutid}` — `POST /almaws/v1/task-lists/printouts/{printout_id}`: Printout Service
- `get/almaws/v1/task-lists/requested-resources` — `GET /almaws/v1/task-lists/requested-resources`: Get Requested Resources
- `post/almaws/v1/task-lists/requested-resources` — `POST /almaws/v1/task-lists/requested-resources`: Act on Requested Resources
- `get/almaws/v1/task-lists/rs/lending-requests` — `GET /almaws/v1/task-lists/rs/lending-requests`: Get Lending Requests
- `post/almaws/v1/task-lists/rs/lending-requests` — `POST /almaws/v1/task-lists/rs/lending-requests`: Act on Lending Requests
- `get/almaws/v1/task-lists/test` — `GET /almaws/v1/task-lists/test`: GET Task-lists Test API
- `post/almaws/v1/task-lists/test` — `POST /almaws/v1/task-lists/test`: POST Task-lists Test API

## Verify

Run `bun test` inside `packages/apisguru-apis-exlibrisgroup.com-tasklists-1.0-openapi/`.
