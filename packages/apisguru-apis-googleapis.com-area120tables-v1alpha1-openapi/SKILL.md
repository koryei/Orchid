---
name: apisguru-apis-googleapis-com-area120tables-v1alpha1-openapi
description: Call the Area120 Tables API API (version v1alpha1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-area120tables-v1alpha1-openapi. Use when a task mentions Area120 Tables API or operations such as area120tables.tables.list, area120tables.workspaces.list, area120tables.workspaces.get.
---

# Area120 Tables API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Area120 Tables API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-area120tables-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-area120tables-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://area120tables.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `area120tables.tables.list` — `GET /v1alpha1/tables`: Lists tables for the user.
- `area120tables.workspaces.list` — `GET /v1alpha1/workspaces`: Lists workspaces for the user.
- `area120tables.workspaces.get` — `GET /v1alpha1/{name}`: Gets a workspace.
- `area120tables.tables.rows.delete` — `DELETE /v1alpha1/{name}`: Deletes a row.
- `area120tables.tables.rows.patch` — `PATCH /v1alpha1/{name}`: Updates a row.
- `area120tables.tables.rows.list` — `GET /v1alpha1/{parent}/rows`: Lists rows in a table.
- `area120tables.tables.rows.create` — `POST /v1alpha1/{parent}/rows`: Creates a row.
- `area120tables.tables.rows.batchCreate` — `POST /v1alpha1/{parent}/rows:batchCreate`: Creates multiple rows.
- `area120tables.tables.rows.batchDelete` — `POST /v1alpha1/{parent}/rows:batchDelete`: Deletes multiple rows.
- `area120tables.tables.rows.batchUpdate` — `POST /v1alpha1/{parent}/rows:batchUpdate`: Updates multiple rows.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-area120tables-v1alpha1-openapi/`.
