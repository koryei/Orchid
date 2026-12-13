---
name: apisguru-apis-googleapis-com-replicapool-v1beta1-openapi
description: Call the Replica Pool API (version v1beta1, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-replicapool-v1beta1-openapi. Use when a task mentions Replica Pool or operations such as replicapool.pools.list, replicapool.pools.insert, replicapool.pools.get.
---

# Replica Pool

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Replica Pool API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-replicapool-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-replicapool-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.googleapis.com/replicapool/v1beta1/projects`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (10)

- `replicapool.pools.list` — `GET /{projectName}/zones/{zone}/pools`: List all replica pools.
- `replicapool.pools.insert` — `POST /{projectName}/zones/{zone}/pools`: Inserts a new replica pool.
- `replicapool.pools.get` — `GET /{projectName}/zones/{zone}/pools/{poolName}`: Gets information about a single replica pool.
- `replicapool.pools.delete` — `POST /{projectName}/zones/{zone}/pools/{poolName}`: Deletes a replica pool.
- `replicapool.replicas.list` — `GET /{projectName}/zones/{zone}/pools/{poolName}/replicas`: Lists all replicas in a pool.
- `replicapool.replicas.get` — `GET /{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}`: Gets information about a specific replica.
- `replicapool.replicas.delete` — `POST /{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}`: Deletes a replica from the pool.
- `replicapool.replicas.restart` — `POST /{projectName}/zones/{zone}/pools/{poolName}/replicas/{replicaName}/restart`: Restarts a replica in a pool.
- `replicapool.pools.resize` — `POST /{projectName}/zones/{zone}/pools/{poolName}/resize`: Resize a pool.
- `replicapool.pools.updatetemplate` — `POST /{projectName}/zones/{zone}/pools/{poolName}/updateTemplate`: Update the template used by the pool.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-replicapool-v1beta1-openapi/`.
