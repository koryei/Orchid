---
name: apisguru-apis-googleapis-com-datamigration-v1beta1-openapi
description: Call the Database Migration API API (version v1beta1, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datamigration-v1beta1-openapi. Use when a task mentions Database Migration API or operations such as datamigration.projects.locations.migrationJobs.generateSshScript, datamigration.projects.locations.operations.get, datamigration.projects.locations.operations.delete.
---

# Database Migration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Database Migration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datamigration-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datamigration-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datamigration.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (20)

- `datamigration.projects.locations.migrationJobs.generateSshScript` — `POST /v1beta1/{migrationJob}:generateSshScript`: Generate a SSH configuration script to configure the reverse SSH connectivity.
- `datamigration.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `datamigration.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `datamigration.projects.locations.migrationJobs.patch` — `PATCH /v1beta1/{name}`: Updates the parameters of a single migration job.
- `datamigration.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `datamigration.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datamigration.projects.locations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `datamigration.projects.locations.migrationJobs.promote` — `POST /v1beta1/{name}:promote`: Promote a migration job, stopping replication to the destination and promoting the destination to…
- `datamigration.projects.locations.migrationJobs.restart` — `POST /v1beta1/{name}:restart`: Restart a stopped or failed migration job, resetting the destination instance to its original…
- `datamigration.projects.locations.migrationJobs.resume` — `POST /v1beta1/{name}:resume`: Resume a migration job that is currently stopped and is resumable (was stopped during CDC phase).
- `datamigration.projects.locations.migrationJobs.start` — `POST /v1beta1/{name}:start`: Start an already created migration job.
- `datamigration.projects.locations.migrationJobs.stop` — `POST /v1beta1/{name}:stop`: Stops a running migration job.
- `datamigration.projects.locations.migrationJobs.verify` — `POST /v1beta1/{name}:verify`: Verify a migration job, making sure the destination can reach the source and that all…
- `datamigration.projects.locations.connectionProfiles.list` — `GET /v1beta1/{parent}/connectionProfiles`: Retrieve a list of all connection profiles in a given project and location.
- `datamigration.projects.locations.connectionProfiles.create` — `POST /v1beta1/{parent}/connectionProfiles`: Creates a new connection profile in a given project and location.
- `datamigration.projects.locations.migrationJobs.list` — `GET /v1beta1/{parent}/migrationJobs`: Lists migration jobs in a given project and location.
- `datamigration.projects.locations.migrationJobs.create` — `POST /v1beta1/{parent}/migrationJobs`: Creates a new migration job in a given project and location.
- `datamigration.projects.locations.migrationJobs.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `datamigration.projects.locations.migrationJobs.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `datamigration.projects.locations.migrationJobs.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datamigration-v1beta1-openapi/`.
