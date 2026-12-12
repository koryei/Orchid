---
name: apisguru-apis-googleapis-com-datastore-v1-openapi
description: Call the Cloud Datastore API API (version v1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datastore-v1-openapi. Use when a task mentions Cloud Datastore API or operations such as datastore.projects.indexes.list, datastore.projects.indexes.create, datastore.projects.indexes.get.
---

# Cloud Datastore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Datastore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datastore-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datastore-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datastore.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (18)

- `datastore.projects.indexes.list` — `GET /v1/projects/{projectId}/indexes`: Lists the indexes that match the specified filters.
- `datastore.projects.indexes.create` — `POST /v1/projects/{projectId}/indexes`: Creates the specified index.
- `datastore.projects.indexes.get` — `GET /v1/projects/{projectId}/indexes/{indexId}`: Gets an index.
- `datastore.projects.indexes.delete` — `DELETE /v1/projects/{projectId}/indexes/{indexId}`: Deletes an existing index.
- `datastore.projects.allocateIds` — `POST /v1/projects/{projectId}:allocateIds`: Allocates IDs for the given keys, which is useful for referencing an entity before it is inserted.
- `datastore.projects.beginTransaction` — `POST /v1/projects/{projectId}:beginTransaction`: Begins a new transaction.
- `datastore.projects.commit` — `POST /v1/projects/{projectId}:commit`: Commits a transaction, optionally creating, deleting or modifying some entities.
- `datastore.projects.export` — `POST /v1/projects/{projectId}:export`: Exports a copy of all or a subset of entities from Google Cloud Datastore to another storage…
- `datastore.projects.import` — `POST /v1/projects/{projectId}:import`: Imports entities into Google Cloud Datastore.
- `datastore.projects.lookup` — `POST /v1/projects/{projectId}:lookup`: Looks up entities by key.
- `datastore.projects.reserveIds` — `POST /v1/projects/{projectId}:reserveIds`: Prevents the supplied keys' IDs from being auto-allocated by Cloud Datastore.
- `datastore.projects.rollback` — `POST /v1/projects/{projectId}:rollback`: Rolls back a transaction.
- `datastore.projects.runAggregationQuery` — `POST /v1/projects/{projectId}:runAggregationQuery`: Runs an aggregation query.
- `datastore.projects.runQuery` — `POST /v1/projects/{projectId}:runQuery`: Queries for entities.
- `datastore.projects.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `datastore.projects.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `datastore.projects.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datastore.projects.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datastore-v1-openapi/`.
