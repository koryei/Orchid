---
name: apisguru-apis-googleapis-com-spanner-v1-openapi
description: Call the Cloud Spanner API API (version v1, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-spanner-v1-openapi. Use when a task mentions Cloud Spanner API or operations such as spanner.projects.instances.databases.dropDatabase, spanner.projects.instances.databases.getDdl, spanner.projects.instances.databases.updateDdl.
---

# Cloud Spanner API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Spanner API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-spanner-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-spanner-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://spanner.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 40 shown)

- `spanner.projects.instances.databases.dropDatabase` — `DELETE /v1/{database}`: Drops (aka deletes) a Cloud Spanner database.
- `spanner.projects.instances.databases.getDdl` — `GET /v1/{database}/ddl`: Returns the schema of a Cloud Spanner database as a list of formatted DDL statements.
- `spanner.projects.instances.databases.updateDdl` — `PATCH /v1/{database}/ddl`: Updates the schema of a Cloud Spanner database by creating/altering/dropping tables, columns…
- `spanner.projects.instances.databases.sessions.list` — `GET /v1/{database}/sessions`: Lists all sessions in a given database.
- `spanner.projects.instances.databases.sessions.create` — `POST /v1/{database}/sessions`: Creates a new session.
- `spanner.projects.instances.databases.sessions.batchCreate` — `POST /v1/{database}/sessions:batchCreate`: Creates multiple new sessions.
- `spanner.projects.instances.operations.list` — `GET /v1/{name}`: Lists operations that match the specified filter in the request.
- `spanner.projects.instances.operations.delete` — `DELETE /v1/{name}`: Deletes a long-running operation.
- `spanner.projects.instances.databases.patch` — `PATCH /v1/{name}`: Updates a Cloud Spanner database.
- `spanner.projects.instances.databases.getScans` — `GET /v1/{name}/scans`: Request a specific scan with Database-specific data for Cloud Key Visualizer.
- `spanner.projects.instances.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `spanner.scans.list` — `GET /v1/{parent}`: Return available scans given a Database-specific resource name.
- `spanner.projects.instances.backupOperations.list` — `GET /v1/{parent}/backupOperations`: Lists the backup long-running operations in the given instance.
- `spanner.projects.instances.backups.list` — `GET /v1/{parent}/backups`: Lists completed and pending backups.
- `spanner.projects.instances.backups.create` — `POST /v1/{parent}/backups`: Starts creating a new Cloud Spanner Backup.
- `spanner.projects.instances.backups.copy` — `POST /v1/{parent}/backups:copy`: Starts copying a Cloud Spanner Backup.
- `spanner.projects.instances.databaseOperations.list` — `GET /v1/{parent}/databaseOperations`: Lists database longrunning-operations.
- `spanner.projects.instances.databases.databaseRoles.list` — `GET /v1/{parent}/databaseRoles`: Lists Cloud Spanner database roles.
- `spanner.projects.instances.databases.list` — `GET /v1/{parent}/databases`: Lists Cloud Spanner databases.
- `spanner.projects.instances.databases.create` — `POST /v1/{parent}/databases`: Creates a new Cloud Spanner database and starts to prepare it for serving.
- `spanner.projects.instances.databases.restore` — `POST /v1/{parent}/databases:restore`: Create a new database by restoring from a completed backup.
- `spanner.projects.instanceConfigOperations.list` — `GET /v1/{parent}/instanceConfigOperations`: Lists the user-managed instance config long-running operations in the given project.
- `spanner.projects.instanceConfigs.list` — `GET /v1/{parent}/instanceConfigs`: Lists the supported instance configurations for a given project.
- `spanner.projects.instanceConfigs.create` — `POST /v1/{parent}/instanceConfigs`: Creates an instance config and begins preparing it to be used.
- `spanner.projects.instances.list` — `GET /v1/{parent}/instances`: Lists all instances in the given project.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-spanner-v1-openapi/`.
