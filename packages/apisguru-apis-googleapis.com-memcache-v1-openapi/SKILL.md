---
name: apisguru-apis-googleapis-com-memcache-v1-openapi
description: Call the Cloud Memorystore for Memcached API API (version v1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-memcache-v1-openapi. Use when a task mentions Cloud Memorystore for Memcached API or operations such as memcache.projects.locations.instances.rescheduleMaintenance, memcache.projects.locations.operations.get, memcache.projects.locations.operations.delete.
---

# Cloud Memorystore for Memcached API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Memorystore for Memcached API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-memcache-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-memcache-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://memcache.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (12)

- `memcache.projects.locations.instances.rescheduleMaintenance` — `POST /v1/{instance}:rescheduleMaintenance`: Reschedules upcoming maintenance event.
- `memcache.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `memcache.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `memcache.projects.locations.instances.patch` — `PATCH /v1/{name}`: Updates an existing Instance in a given project and location.
- `memcache.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `memcache.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `memcache.projects.locations.instances.applyParameters` — `POST /v1/{name}:applyParameters`: ApplyParameters restarts the set of specified nodes in order to update them to the current set of…
- `memcache.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `memcache.projects.locations.instances.updateParameters` — `PATCH /v1/{name}:updateParameters`: Updates the defined Memcached parameters for an existing instance.
- `memcache.projects.locations.instances.upgrade` — `POST /v1/{name}:upgrade`: Upgrades the Memcache instance to a newer memcached engine version specified in the request.
- `memcache.projects.locations.instances.list` — `GET /v1/{parent}/instances`: Lists Instances in a given location.
- `memcache.projects.locations.instances.create` — `POST /v1/{parent}/instances`: Creates a new Instance in a given location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-memcache-v1-openapi/`.
