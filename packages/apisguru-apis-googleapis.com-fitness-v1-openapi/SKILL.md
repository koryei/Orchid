---
name: apisguru-apis-googleapis-com-fitness-v1-openapi
description: Call the Fitness API API (version v1, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-fitness-v1-openapi. Use when a task mentions Fitness API or operations such as fitness.users.dataSources.list, fitness.users.dataSources.create, fitness.users.dataSources.get.
---

# Fitness API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fitness API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-fitness-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-fitness-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://fitness.googleapis.com/fitness/v1/users`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (13)

- `fitness.users.dataSources.list` — `GET /{userId}/dataSources`: Lists all data sources that are visible to the developer, using the OAuth scopes provided.
- `fitness.users.dataSources.create` — `POST /{userId}/dataSources`: Creates a new data source that is unique across all data sources belonging to this user.
- `fitness.users.dataSources.get` — `GET /{userId}/dataSources/{dataSourceId}`: Returns the specified data source.
- `fitness.users.dataSources.update` — `PUT /{userId}/dataSources/{dataSourceId}`: Updates the specified data source.
- `fitness.users.dataSources.delete` — `DELETE /{userId}/dataSources/{dataSourceId}`: Deletes the specified data source.
- `fitness.users.dataSources.dataPointChanges.list` — `GET /{userId}/dataSources/{dataSourceId}/dataPointChanges`: Queries for user's data point changes for a particular data source.
- `fitness.users.dataSources.datasets.get` — `GET /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}`: Returns a dataset containing all data points whose start and end times overlap with the specified…
- `fitness.users.dataSources.datasets.delete` — `DELETE /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}`: Performs an inclusive delete of all data points whose start and end times have any overlap with…
- `fitness.users.dataSources.datasets.patch` — `PATCH /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}`: Adds data points to a dataset.
- `fitness.users.dataset.aggregate` — `POST /{userId}/dataset:aggregate`: Aggregates data of a certain type or stream into buckets divided by a given type of boundary.
- `fitness.users.sessions.list` — `GET /{userId}/sessions`: Lists sessions previously created.
- `fitness.users.sessions.update` — `PUT /{userId}/sessions/{sessionId}`: Updates or insert a given session.
- `fitness.users.sessions.delete` — `DELETE /{userId}/sessions/{sessionId}`: Deletes a session specified by the given session ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-fitness-v1-openapi/`.
