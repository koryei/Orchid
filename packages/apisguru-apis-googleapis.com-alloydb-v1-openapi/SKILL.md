---
name: apisguru-apis-googleapis-com-alloydb-v1-openapi
description: Call the AlloyDB API API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-alloydb-v1-openapi. Use when a task mentions AlloyDB API or operations such as alloydb.projects.locations.operations.get, alloydb.projects.locations.operations.delete, alloydb.projects.locations.clusters.users.patch.
---

# AlloyDB API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AlloyDB API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-alloydb-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-alloydb-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://alloydb.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `alloydb.projects.locations.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `alloydb.projects.locations.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `alloydb.projects.locations.clusters.users.patch` — `PATCH /v1/{name}`: Updates the parameters of a single User.
- `alloydb.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `alloydb.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `alloydb.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `alloydb.projects.locations.clusters.instances.failover` — `POST /v1/{name}:failover`: Forces a Failover for a highly available instance.
- `alloydb.projects.locations.clusters.instances.injectFault` — `POST /v1/{name}:injectFault`: Injects fault in an instance.
- `alloydb.projects.locations.clusters.promote` — `POST /v1/{name}:promote`: Promotes a SECONDARY cluster.
- `alloydb.projects.locations.clusters.instances.restart` — `POST /v1/{name}:restart`: Restart an Instance in a cluster.
- `alloydb.projects.locations.backups.list` — `GET /v1/{parent}/backups`: Lists Backups in a given project and location.
- `alloydb.projects.locations.backups.create` — `POST /v1/{parent}/backups`: Creates a new Backup in a given project and location.
- `alloydb.projects.locations.clusters.list` — `GET /v1/{parent}/clusters`: Lists Clusters in a given project and location.
- `alloydb.projects.locations.clusters.create` — `POST /v1/{parent}/clusters`: Creates a new Cluster in a given project and location.
- `alloydb.projects.locations.clusters.createsecondary` — `POST /v1/{parent}/clusters:createsecondary`: Creates a cluster of type SECONDARY in the given location using the primary cluster as the source.
- `alloydb.projects.locations.clusters.restore` — `POST /v1/{parent}/clusters:restore`: Creates a new Cluster in a given project and location, with a volume restored from the provided…
- `alloydb.projects.locations.clusters.instances.getConnectionInfo` — `GET /v1/{parent}/connectionInfo`: Get instance metadata used for a connection.
- `alloydb.projects.locations.clusters.instances.list` — `GET /v1/{parent}/instances`: Lists Instances in a given project and location.
- `alloydb.projects.locations.clusters.instances.create` — `POST /v1/{parent}/instances`: Creates a new Instance in a given project and location.
- `alloydb.projects.locations.clusters.instances.createsecondary` — `POST /v1/{parent}/instances:createsecondary`: Creates a new SECONDARY Instance in a given project and location.
- `alloydb.projects.locations.supportedDatabaseFlags.list` — `GET /v1/{parent}/supportedDatabaseFlags`: Lists SupportedDatabaseFlags for a given project and location.
- `alloydb.projects.locations.clusters.users.list` — `GET /v1/{parent}/users`: Lists Users in a given project and location.
- `alloydb.projects.locations.clusters.users.create` — `POST /v1/{parent}/users`: Creates a new User in a given project, location, and cluster.
- `alloydb.projects.locations.clusters.generateClientCertificate` — `POST /v1/{parent}:generateClientCertificate`: Generate a client certificate signed by a Cluster CA.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-alloydb-v1-openapi/`.
