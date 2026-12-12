---
name: apisguru-apis-openlinksw-com-osdb-1-0-0-openapi
description: Call the OSDB REST API v1 API (version 1.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openlinksw.com-osdb-1.0.0-openapi. Use when a task mentions OSDB REST API v1 or operations such as listActions, describeAction, executeAction.
---

# OSDB REST API v1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OSDB REST API v1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openlinksw.com-osdb-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openlinksw.com-osdb-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://osdb.openlinksw.com/osdb`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `listActions` — `GET /api/v1/actions/{serviceId}`: List actions
- `describeAction` — `GET /api/v1/actions/{serviceId}/{actionId}`: Describe action
- `executeAction` — `POST /api/v1/actions/{serviceId}/{actionId}/exec`: Execute action
- `actionHelp` — `GET /api/v1/actions/{serviceId}/{actionId}/help`: Action help
- `login` — `GET /api/v1/login`: Login
- `logout` — `GET /api/v1/logout`: Logout
- `listServices` — `GET /api/v1/services`: List services
- `loadService` — `POST /api/v1/services`: Load service
- `describeService` — `GET /api/v1/services/{serviceId}`: Describe service
- `unloadService` — `DELETE /api/v1/services/{serviceId}`: Unload service

## Verify

Run `bun test` inside `packages/apisguru-apis-openlinksw.com-osdb-1.0.0-openapi/`.
