---
name: apisguru-apis-googleapis-com-datastore-v1beta3-openapi
description: Call the Cloud Datastore API API (version v1beta3, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datastore-v1beta3-openapi. Use when a task mentions Cloud Datastore API or operations such as datastore.projects.allocateIds, datastore.projects.beginTransaction, datastore.projects.commit.
---

# Cloud Datastore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Datastore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datastore-v1beta3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datastore-v1beta3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datastore.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `datastore.projects.allocateIds` — `POST /v1beta3/projects/{projectId}:allocateIds`: Allocates IDs for the given keys, which is useful for referencing an entity before it is inserted.
- `datastore.projects.beginTransaction` — `POST /v1beta3/projects/{projectId}:beginTransaction`: Begins a new transaction.
- `datastore.projects.commit` — `POST /v1beta3/projects/{projectId}:commit`: Commits a transaction, optionally creating, deleting or modifying some entities.
- `datastore.projects.lookup` — `POST /v1beta3/projects/{projectId}:lookup`: Looks up entities by key.
- `datastore.projects.reserveIds` — `POST /v1beta3/projects/{projectId}:reserveIds`: Prevents the supplied keys' IDs from being auto-allocated by Cloud Datastore.
- `datastore.projects.rollback` — `POST /v1beta3/projects/{projectId}:rollback`: Rolls back a transaction.
- `datastore.projects.runAggregationQuery` — `POST /v1beta3/projects/{projectId}:runAggregationQuery`: Runs an aggregation query.
- `datastore.projects.runQuery` — `POST /v1beta3/projects/{projectId}:runQuery`: Queries for entities.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datastore-v1beta3-openapi/`.
