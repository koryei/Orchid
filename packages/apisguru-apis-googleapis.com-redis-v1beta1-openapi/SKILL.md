---
name: apisguru-apis-googleapis-com-redis-v1beta1-openapi
description: Call the Google Cloud Memorystore for Redis API API (version v1beta1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-redis-v1beta1-openapi. Use when a task mentions Google Cloud Memorystore for Redis API or operations such as redis.projects.locations.operations.get, redis.projects.locations.operations.delete, redis.projects.locations.instances.patch.
---

# Google Cloud Memorystore for Redis API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Cloud Memorystore for Redis API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-redis-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-redis-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://redis.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `redis.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `redis.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `redis.projects.locations.instances.patch` — `PATCH /v1beta1/{name}`: Updates the metadata and configuration of a specific Redis instance.
- `redis.projects.locations.instances.getAuthString` — `GET /v1beta1/{name}/authString`: Gets the AUTH string for a Redis instance.
- `redis.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `redis.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `redis.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `redis.projects.locations.instances.export` — `POST /v1beta1/{name}:export`: Export Redis instance data into a Redis RDB format file in Cloud Storage.
- `redis.projects.locations.instances.failover` — `POST /v1beta1/{name}:failover`: Initiates a failover of the primary node to current replica node for a specific STANDARD tier…
- `redis.projects.locations.instances.import` — `POST /v1beta1/{name}:import`: Import a Redis RDB snapshot file from Cloud Storage into a Redis instance.
- `redis.projects.locations.instances.rescheduleMaintenance` — `POST /v1beta1/{name}:rescheduleMaintenance`: Reschedule maintenance for a given instance in a given project and location.
- `redis.projects.locations.instances.upgrade` — `POST /v1beta1/{name}:upgrade`: Upgrades Redis instance to the newer Redis version specified in the request.
- `redis.projects.locations.clusters.list` — `GET /v1beta1/{parent}/clusters`: Lists all Redis clusters owned by a project in either the specified location (region) or all…
- `redis.projects.locations.clusters.create` — `POST /v1beta1/{parent}/clusters`: Creates a Redis cluster based on the specified properties.
- `redis.projects.locations.instances.list` — `GET /v1beta1/{parent}/instances`: Lists all Redis instances owned by a project in either the specified location (region) or all…
- `redis.projects.locations.instances.create` — `POST /v1beta1/{parent}/instances`: Creates a Redis instance based on the specified tier and memory size.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-redis-v1beta1-openapi/`.
