---
name: apisguru-apis-googleapis-com-bigtableadmin-v2-openapi
description: Call the Cloud Bigtable Admin API API (version v2, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-bigtableadmin-v2-openapi. Use when a task mentions Cloud Bigtable Admin API or operations such as bigtableadmin.projects.instances.tables.get, bigtableadmin.projects.instances.clusters.update, bigtableadmin.projects.instances.tables.delete.
---

# Cloud Bigtable Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Bigtable Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-bigtableadmin-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-bigtableadmin-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://bigtableadmin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 27 shown)

- `bigtableadmin.projects.instances.tables.get` — `GET /v2/{name}`: Gets metadata information about the specified table.
- `bigtableadmin.projects.instances.clusters.update` — `PUT /v2/{name}`: Updates a cluster within an instance.
- `bigtableadmin.projects.instances.tables.delete` — `DELETE /v2/{name}`: Permanently deletes a specified table and all of its data.
- `bigtableadmin.projects.instances.tables.patch` — `PATCH /v2/{name}`: Updates a specified table.
- `bigtableadmin.projects.locations.list` — `GET /v2/{name}/locations`: Lists information about the supported locations for this service.
- `bigtableadmin.operations.projects.operations.list` — `GET /v2/{name}/operations`: Lists operations that match the specified filter in the request.
- `bigtableadmin.projects.instances.tables.checkConsistency` — `POST /v2/{name}:checkConsistency`: Checks replication consistency based on a consistency token, that is, if replication has caught up…
- `bigtableadmin.projects.instances.tables.dropRowRange` — `POST /v2/{name}:dropRowRange`: Permanently drop/delete a row range from a specified table.
- `bigtableadmin.projects.instances.tables.generateConsistencyToken` — `POST /v2/{name}:generateConsistencyToken`: Generates a consistency token for a Table, which can be used in CheckConsistency to check whether…
- `bigtableadmin.projects.instances.tables.modifyColumnFamilies` — `POST /v2/{name}:modifyColumnFamilies`: Performs a series of column family modifications on the specified table.
- `bigtableadmin.projects.instances.tables.undelete` — `POST /v2/{name}:undelete`: Restores a specified table which was accidentally deleted.
- `bigtableadmin.projects.instances.appProfiles.list` — `GET /v2/{parent}/appProfiles`: Lists information about app profiles in an instance.
- `bigtableadmin.projects.instances.appProfiles.create` — `POST /v2/{parent}/appProfiles`: Creates an app profile within an instance.
- `bigtableadmin.projects.instances.clusters.backups.list` — `GET /v2/{parent}/backups`: Lists Cloud Bigtable backups.
- `bigtableadmin.projects.instances.clusters.backups.create` — `POST /v2/{parent}/backups`: Starts creating a new Cloud Bigtable Backup.
- `bigtableadmin.projects.instances.clusters.backups.copy` — `POST /v2/{parent}/backups:copy`: Copy a Cloud Bigtable backup to a new backup in the destination cluster located in the destination…
- `bigtableadmin.projects.instances.clusters.list` — `GET /v2/{parent}/clusters`: Lists information about clusters in an instance.
- `bigtableadmin.projects.instances.clusters.create` — `POST /v2/{parent}/clusters`: Creates a cluster within an instance.
- `bigtableadmin.projects.instances.clusters.hotTablets.list` — `GET /v2/{parent}/hotTablets`: Lists hot tablets in a cluster, within the time range provided.
- `bigtableadmin.projects.instances.list` — `GET /v2/{parent}/instances`: Lists information about instances in a project.
- `bigtableadmin.projects.instances.create` — `POST /v2/{parent}/instances`: Create an instance within a project.
- `bigtableadmin.projects.instances.tables.list` — `GET /v2/{parent}/tables`: Lists all tables served from a specified instance.
- `bigtableadmin.projects.instances.tables.create` — `POST /v2/{parent}/tables`: Creates a new table in the specified instance.
- `bigtableadmin.projects.instances.tables.restore` — `POST /v2/{parent}/tables:restore`: Create a new table by restoring from a completed backup.
- `bigtableadmin.projects.instances.tables.getIamPolicy` — `POST /v2/{resource}:getIamPolicy`: Gets the access control policy for a Table or Backup resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-bigtableadmin-v2-openapi/`.
