---
name: apisguru-apis-docker-com-dvp-1-0-0-openapi
description: Call the DVP Data API API (version 1.0.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-docker.com-dvp-1.0.0-openapi. Use when a task mentions DVP Data API or operations such as getNamespaces, getNamespace, getNamespaceYears.
---

# DVP Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DVP Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-docker.com-dvp-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-docker.com-dvp-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://hub.docker.com/api/publisher/analytics/v1`.
4. Authentication: HTTP Bearer (`HubAuth`).

## Operations (8)

- `getNamespaces` — `GET /`: Get namespaces and repos
- `getNamespace` — `GET /namespaces/{namespace}`: Get namespace
- `getNamespaceYears` — `GET /namespaces/{namespace}/pulls/exports/years`: Get years with data
- `getNamespaceTimespans` — `GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}`: Get timespans with data
- `getNamespaceTimespanMetadata` — `GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}`: Get namespace metadata for timespan
- `getNamespaceDataByTimespan` — `GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}/{dataview}`: Get namespace data for timespan
- `PostUsers2FALogin` — `POST /v2/users/2fa-login`: Second factor authentication.
- `PostUsersLogin` — `POST /v2/users/login`: Create an authentication token

## Verify

Run `bun test` inside `packages/apisguru-apis-docker.com-dvp-1.0.0-openapi/`.
