---
name: apisguru-apis-googleapis-com-doubleclickbidmanager-v2-openapi
description: Call the DoubleClick Bid Manager API API (version v2, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-doubleclickbidmanager-v2-openapi. Use when a task mentions DoubleClick Bid Manager API or operations such as doubleclickbidmanager.queries.list, doubleclickbidmanager.queries.create, doubleclickbidmanager.queries.get.
---

# DoubleClick Bid Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DoubleClick Bid Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-doubleclickbidmanager-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-doubleclickbidmanager-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://doubleclickbidmanager.googleapis.com/v2`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `doubleclickbidmanager.queries.list` — `GET /queries`: Lists queries created by the current user.
- `doubleclickbidmanager.queries.create` — `POST /queries`: Creates a query.
- `doubleclickbidmanager.queries.get` — `GET /queries/{queryId}`: Retrieves a query.
- `doubleclickbidmanager.queries.delete` — `DELETE /queries/{queryId}`: Deletes a query as well as the associated reports.
- `doubleclickbidmanager.queries.reports.list` — `GET /queries/{queryId}/reports`: Lists reports associated with a query.
- `doubleclickbidmanager.queries.reports.get` — `GET /queries/{queryId}/reports/{reportId}`: Retrieves a report.
- `doubleclickbidmanager.queries.run` — `POST /queries/{queryId}:run`: Runs a stored query to generate a report.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-doubleclickbidmanager-v2-openapi/`.
