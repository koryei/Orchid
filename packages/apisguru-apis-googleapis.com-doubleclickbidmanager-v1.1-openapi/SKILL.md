---
name: apisguru-apis-googleapis-com-doubleclickbidmanager-v1-1-openapi
description: Call the DoubleClick Bid Manager API API (version v1.1, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-doubleclickbidmanager-v1.1-openapi. Use when a task mentions DoubleClick Bid Manager API or operations such as doubleclickbidmanager.queries.listqueries, doubleclickbidmanager.reports.listreports, doubleclickbidmanager.queries.createquery.
---

# DoubleClick Bid Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DoubleClick Bid Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-doubleclickbidmanager-v1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-doubleclickbidmanager-v1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://doubleclickbidmanager.googleapis.com/doubleclickbidmanager/v1.1`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (6)

- `doubleclickbidmanager.queries.listqueries` — `GET /queries`: Retrieves stored queries.
- `doubleclickbidmanager.reports.listreports` — `GET /queries/{queryId}/reports`: Retrieves stored reports.
- `doubleclickbidmanager.queries.createquery` — `POST /query`: Creates a query.
- `doubleclickbidmanager.queries.getquery` — `GET /query/{queryId}`: Retrieves a stored query.
- `doubleclickbidmanager.queries.runquery` — `POST /query/{queryId}`: Runs a stored query to generate a report.
- `doubleclickbidmanager.queries.deletequery` — `DELETE /query/{queryId}`: Deletes a stored query as well as the associated stored reports.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-doubleclickbidmanager-v1.1-openapi/`.
