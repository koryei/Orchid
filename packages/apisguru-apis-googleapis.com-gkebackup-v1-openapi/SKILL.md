---
name: apisguru-apis-googleapis-com-gkebackup-v1-openapi
description: Call the Backup for GKE API API (version v1, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-gkebackup-v1-openapi. Use when a task mentions Backup for GKE API or operations such as gkebackup.projects.locations.restorePlans.restores.volumeRestores.get, gkebackup.projects.locations.restorePlans.restores.delete, gkebackup.projects.locations.restorePlans.restores.patch.
---

# Backup for GKE API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Backup for GKE API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-gkebackup-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-gkebackup-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gkebackup.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (19)

- `gkebackup.projects.locations.restorePlans.restores.volumeRestores.get` — `GET /v1/{name}`: Retrieve the details of a single VolumeRestore.
- `gkebackup.projects.locations.restorePlans.restores.delete` — `DELETE /v1/{name}`: Deletes an existing Restore.
- `gkebackup.projects.locations.restorePlans.restores.patch` — `PATCH /v1/{name}`: Update a Restore.
- `gkebackup.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `gkebackup.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `gkebackup.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `gkebackup.projects.locations.backupPlans.list` — `GET /v1/{parent}/backupPlans`: Lists BackupPlans in a given location.
- `gkebackup.projects.locations.backupPlans.create` — `POST /v1/{parent}/backupPlans`: Creates a new BackupPlan in a given location.
- `gkebackup.projects.locations.backupPlans.backups.list` — `GET /v1/{parent}/backups`: Lists the Backups for a given BackupPlan.
- `gkebackup.projects.locations.backupPlans.backups.create` — `POST /v1/{parent}/backups`: Creates a Backup for the given BackupPlan.
- `gkebackup.projects.locations.restorePlans.list` — `GET /v1/{parent}/restorePlans`: Lists RestorePlans in a given location.
- `gkebackup.projects.locations.restorePlans.create` — `POST /v1/{parent}/restorePlans`: Creates a new RestorePlan in a given location.
- `gkebackup.projects.locations.restorePlans.restores.list` — `GET /v1/{parent}/restores`: Lists the Restores for a given RestorePlan.
- `gkebackup.projects.locations.restorePlans.restores.create` — `POST /v1/{parent}/restores`: Creates a new Restore for the given RestorePlan.
- `gkebackup.projects.locations.backupPlans.backups.volumeBackups.list` — `GET /v1/{parent}/volumeBackups`: Lists the VolumeBackups for a given Backup.
- `gkebackup.projects.locations.restorePlans.restores.volumeRestores.list` — `GET /v1/{parent}/volumeRestores`: Lists the VolumeRestores for a given Restore.
- `gkebackup.projects.locations.restorePlans.restores.volumeRestores.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `gkebackup.projects.locations.restorePlans.restores.volumeRestores.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `gkebackup.projects.locations.restorePlans.restores.volumeRestores.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-gkebackup-v1-openapi/`.
