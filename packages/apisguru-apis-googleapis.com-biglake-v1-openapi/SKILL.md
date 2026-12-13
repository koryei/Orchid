---
name: apisguru-apis-googleapis-com-biglake-v1-openapi
description: Call the BigLake API API (version v1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-biglake-v1-openapi. Use when a task mentions BigLake API or operations such as biglake.projects.locations.catalogs.databases.tables.get, biglake.projects.locations.catalogs.databases.tables.delete, biglake.projects.locations.catalogs.databases.tables.patch.
---

# BigLake API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BigLake API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-biglake-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-biglake-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://biglake.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `biglake.projects.locations.catalogs.databases.tables.get` — `GET /v1/{name}`: Gets the table specified by the resource name.
- `biglake.projects.locations.catalogs.databases.tables.delete` — `DELETE /v1/{name}`: Deletes an existing table specified by the table ID.
- `biglake.projects.locations.catalogs.databases.tables.patch` — `PATCH /v1/{name}`: Updates an existing table specified by the table ID.
- `biglake.projects.locations.catalogs.databases.tables.rename` — `POST /v1/{name}:rename`: Renames an existing table specified by the table ID.
- `biglake.projects.locations.catalogs.list` — `GET /v1/{parent}/catalogs`: List all catalogs in a specified project.
- `biglake.projects.locations.catalogs.create` — `POST /v1/{parent}/catalogs`: Creates a new catalog.
- `biglake.projects.locations.catalogs.databases.list` — `GET /v1/{parent}/databases`: List all databases in a specified catalog.
- `biglake.projects.locations.catalogs.databases.create` — `POST /v1/{parent}/databases`: Creates a new database.
- `biglake.projects.locations.catalogs.databases.tables.list` — `GET /v1/{parent}/tables`: List all tables in a specified database.
- `biglake.projects.locations.catalogs.databases.tables.create` — `POST /v1/{parent}/tables`: Creates a new table.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-biglake-v1-openapi/`.
