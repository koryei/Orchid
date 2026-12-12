---
name: apisguru-apis-googleapis-com-metastore-v1alpha-openapi
description: Call the Dataproc Metastore API API (version v1alpha, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-metastore-v1alpha-openapi. Use when a task mentions Dataproc Metastore API or operations such as metastore.projects.locations.services.metadataImports.get, metastore.projects.locations.services.migrationExecutions.delete, metastore.projects.locations.services.metadataImports.patch.
---

# Dataproc Metastore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Dataproc Metastore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-metastore-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-metastore-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://metastore.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (24)

- `metastore.projects.locations.services.metadataImports.get` — `GET /v1alpha/{name}`: Gets details of a single import.
- `metastore.projects.locations.services.migrationExecutions.delete` — `DELETE /v1alpha/{name}`: Deletes a single migration execution.
- `metastore.projects.locations.services.metadataImports.patch` — `PATCH /v1alpha/{name}`: Updates a single import.
- `metastore.projects.locations.list` — `GET /v1alpha/{name}/locations`: Lists information about the supported locations for this service.
- `metastore.projects.locations.operations.list` — `GET /v1alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `metastore.projects.locations.operations.cancel` — `POST /v1alpha/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `metastore.projects.locations.services.backups.list` — `GET /v1alpha/{parent}/backups`: Lists backups in a service.
- `metastore.projects.locations.services.backups.create` — `POST /v1alpha/{parent}/backups`: Creates a new backup in a given project and location.
- `metastore.projects.locations.federations.list` — `GET /v1alpha/{parent}/federations`: Lists federations in a project and location.
- `metastore.projects.locations.federations.create` — `POST /v1alpha/{parent}/federations`: Creates a metastore federation in a project and location.
- `metastore.projects.locations.services.metadataImports.list` — `GET /v1alpha/{parent}/metadataImports`: Lists imports in a service.
- `metastore.projects.locations.services.metadataImports.create` — `POST /v1alpha/{parent}/metadataImports`: Creates a new MetadataImport in a given project and location.
- `metastore.projects.locations.services.list` — `GET /v1alpha/{parent}/services`: Lists services in a project and location.
- `metastore.projects.locations.services.create` — `POST /v1alpha/{parent}/services`: Creates a metastore service in a project and location.
- `metastore.projects.locations.services.databases.tables.getIamPolicy` — `GET /v1alpha/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `metastore.projects.locations.services.removeIamPolicy` — `POST /v1alpha/{resource}:removeIamPolicy`: Removes the attached IAM policies for a resource
- `metastore.projects.locations.services.databases.tables.setIamPolicy` — `POST /v1alpha/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `metastore.projects.locations.services.databases.tables.testIamPermissions` — `POST /v1alpha/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.
- `metastore.projects.locations.services.alterLocation` — `POST /v1alpha/{service}:alterLocation`: Alter metadata resource location.
- `metastore.projects.locations.services.alterTableProperties` — `POST /v1alpha/{service}:alterTableProperties`: Alter metadata table properties.
- `metastore.projects.locations.services.exportMetadata` — `POST /v1alpha/{service}:exportMetadata`: Exports metadata from a service.
- `metastore.projects.locations.services.moveTableToDatabase` — `POST /v1alpha/{service}:moveTableToDatabase`: Move a table to another database.
- `metastore.projects.locations.services.queryMetadata` — `POST /v1alpha/{service}:queryMetadata`: Query DPMS metadata.
- `metastore.projects.locations.services.restore` — `POST /v1alpha/{service}:restore`: Restores a service from a backup.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-metastore-v1alpha-openapi/`.
