---
name: apisguru-apis-googleapis-com-metastore-v1beta-openapi
description: Call the Dataproc Metastore API (version v1beta, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-metastore-v1beta-openapi. Use when a task mentions Dataproc Metastore, a Hive metastore in Google Cloud, or operations such as metastore.projects.locations.services.metadataImports.get, metastore.projects.locations.services.migrationExecutions.delete, metastore.projects.locations.services.metadataImports.patch.
---

# Dataproc Metastore API

<!-- orchid-docs: polished -->

## When to use this

Use it when a task needs to read or change Dataproc Metastore resources in Google Cloud, and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the metastore services in `projects/p/locations/us-central1`." -> `list_services`
- "Create a metastore service, or restore one from a backup." -> `create_service`, `restore_service`
- "Export the metadata of a service to a Cloud Storage folder." -> `export_metadata`
- "Run a read-only SQL query against the metadata database." -> `query_metadata`
- "Move a Hive table into another database, or change a table's properties." -> `move_table_to_database`, `alter_table_properties`
- "Change the storage location of a database, table or partition." -> `alter_location`
- "List the backups of a service, or create a new backup." -> `list_backups`, `create_backup`
- "Which locations does the Metastore API support?" -> `list_locations`
- "Who may read this database or table? Check, grant or remove IAM access." -> `get_iam_policy`, `set_iam_policy`, `test_iam_permissions`, `remove_iam_policy`
- "Is my long-running operation finished? Cancel it if not." -> `list_operations`, `cancel_operation`
- "List, create or update metadata imports, or list federations." -> `list_metadata_imports`, `create_metadata_import`, `update_metadata_import`, `list_federations`, `create_federation`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-metastore-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). Create a client with `createClient({ accessToken })` or `new DataprocMetastoreClient(options)`.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-metastore-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; call them through `MCP_SERVER.callTool(name, input)`.
3. Base URL: `https://metastore.googleapis.com/`.
4. Authentication: OAuth 2.0, either the implicit flow (`Oauth2`) or the authorization-code flow (`Oauth2c`), with the scope `https://www.googleapis.com/auth/cloud-platform`. Pass the access token as `accessToken`; the client sends it as `Authorization: Bearer <token>`.

Resource names follow the Google Cloud pattern, for example `projects/my-project/locations/us-central1/services/my-service/databases/my-db/tables/my-table`. The MCP schemas check this shape before a call is sent.

## Operations (24)

- `metastore.projects.locations.services.metadataImports.get` - `GET /v1beta/{name}`: Gets details of a single import.
- `metastore.projects.locations.services.migrationExecutions.delete` - `DELETE /v1beta/{name}`: Deletes a single migration execution.
- `metastore.projects.locations.services.metadataImports.patch` - `PATCH /v1beta/{name}`: Updates a single import.
- `metastore.projects.locations.list` - `GET /v1beta/{name}/locations`: Lists information about the supported locations for this service.
- `metastore.projects.locations.operations.list` - `GET /v1beta/{name}/operations`: Lists operations that match the specified filter in the request.
- `metastore.projects.locations.operations.cancel` - `POST /v1beta/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `metastore.projects.locations.services.backups.list` - `GET /v1beta/{parent}/backups`: Lists backups in a service.
- `metastore.projects.locations.services.backups.create` - `POST /v1beta/{parent}/backups`: Creates a new backup in a given project and location.
- `metastore.projects.locations.federations.list` - `GET /v1beta/{parent}/federations`: Lists federations in a project and location.
- `metastore.projects.locations.federations.create` - `POST /v1beta/{parent}/federations`: Creates a metastore federation in a project and location.
- `metastore.projects.locations.services.metadataImports.list` - `GET /v1beta/{parent}/metadataImports`: Lists imports in a service.
- `metastore.projects.locations.services.metadataImports.create` - `POST /v1beta/{parent}/metadataImports`: Creates a new MetadataImport in a given project and location.
- `metastore.projects.locations.services.list` - `GET /v1beta/{parent}/services`: Lists services in a project and location.
- `metastore.projects.locations.services.create` - `POST /v1beta/{parent}/services`: Creates a metastore service in a project and location.
- `metastore.projects.locations.services.databases.tables.getIamPolicy` - `GET /v1beta/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `metastore.projects.locations.services.removeIamPolicy` - `POST /v1beta/{resource}:removeIamPolicy`: Removes the attached IAM policies for a resource.
- `metastore.projects.locations.services.databases.tables.setIamPolicy` - `POST /v1beta/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `metastore.projects.locations.services.databases.tables.testIamPermissions` - `POST /v1beta/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.
- `metastore.projects.locations.services.alterLocation` - `POST /v1beta/{service}:alterLocation`: Alter metadata resource location.
- `metastore.projects.locations.services.alterTableProperties` - `POST /v1beta/{service}:alterTableProperties`: Alter metadata table properties.
- `metastore.projects.locations.services.exportMetadata` - `POST /v1beta/{service}:exportMetadata`: Exports metadata from a service.
- `metastore.projects.locations.services.moveTableToDatabase` - `POST /v1beta/{service}:moveTableToDatabase`: Move a table to another database.
- `metastore.projects.locations.services.queryMetadata` - `POST /v1beta/{service}:queryMetadata`: Query DPMS metadata.
- `metastore.projects.locations.services.restore` - `POST /v1beta/{service}:restore`: Restores a service from a backup.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-metastore-v1beta-openapi/`.
