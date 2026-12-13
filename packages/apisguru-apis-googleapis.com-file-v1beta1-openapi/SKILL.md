---
name: apisguru-apis-googleapis-com-file-v1beta1-openapi
description: Call the Cloud Filestore API API (version v1beta1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-file-v1beta1-openapi. Use when a task mentions Cloud Filestore API or operations such as file.projects.locations.operations.get, file.projects.locations.operations.delete, file.projects.locations.instances.snapshots.patch.
---

# Cloud Filestore API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Filestore API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-file-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-file-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://file.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `file.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `file.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `file.projects.locations.instances.snapshots.patch` — `PATCH /v1beta1/{name}`: Updates the settings of a specific snapshot.
- `file.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `file.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `file.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `file.projects.locations.instances.restore` — `POST /v1beta1/{name}:restore`: Restores an existing instance's file share from a backup.
- `file.projects.locations.instances.revert` — `POST /v1beta1/{name}:revert`: Revert an existing instance's file system to a specified snapshot.
- `file.projects.locations.backups.list` — `GET /v1beta1/{parent}/backups`: Lists all backups in a project for either a specified location or for all locations.
- `file.projects.locations.backups.create` — `POST /v1beta1/{parent}/backups`: Creates a backup.
- `file.projects.locations.instances.list` — `GET /v1beta1/{parent}/instances`: Lists all instances in a project for either a specified location or for all locations.
- `file.projects.locations.instances.create` — `POST /v1beta1/{parent}/instances`: Creates an instance.
- `file.projects.locations.instances.shares.list` — `GET /v1beta1/{parent}/shares`: Lists all shares for a specified instance.
- `file.projects.locations.instances.shares.create` — `POST /v1beta1/{parent}/shares`: Creates a share.
- `file.projects.locations.instances.snapshots.list` — `GET /v1beta1/{parent}/snapshots`: Lists all snapshots in a project for either a specified location or for all locations.
- `file.projects.locations.instances.snapshots.create` — `POST /v1beta1/{parent}/snapshots`: Creates a snapshot.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-file-v1beta1-openapi/`.
