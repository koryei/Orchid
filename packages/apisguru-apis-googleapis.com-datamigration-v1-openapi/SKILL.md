---
name: apisguru-apis-googleapis-com-datamigration-v1-openapi
description: Call the Database Migration API API (version v1, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-datamigration-v1-openapi. Use when a task mentions Database Migration API or operations such as datamigration.projects.locations.conversionWorkspaces.describeConversionWorkspaceRevisions, datamigration.projects.locations.conversionWorkspaces.describeDatabaseEntities, datamigration.projects.locations.conversionWorkspaces.searchBackgroundJobs.
---

# Database Migration API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Database Migration API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-datamigration-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-datamigration-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://datamigration.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 38 shown)

- `datamigration.projects.locations.conversionWorkspaces.describeConversionWorkspaceRevisions` — `GET /v1/{conversionWorkspace}:describeConversionWorkspaceRevisions`: Retrieves a list of committed revisions of a specific conversion workspace.
- `datamigration.projects.locations.conversionWorkspaces.describeDatabaseEntities` — `GET /v1/{conversionWorkspace}:describeDatabaseEntities`: Describes the database entities tree for a specific conversion workspace and a specific tree type.
- `datamigration.projects.locations.conversionWorkspaces.searchBackgroundJobs` — `GET /v1/{conversionWorkspace}:searchBackgroundJobs`: Searches/lists the background jobs for a specific conversion workspace.
- `datamigration.projects.locations.migrationJobs.generateSshScript` — `POST /v1/{migrationJob}:generateSshScript`: Generate a SSH configuration script to configure the reverse SSH connectivity.
- `datamigration.projects.locations.migrationJobs.generateTcpProxyScript` — `POST /v1/{migrationJob}:generateTcpProxyScript`: Generate a TCP Proxy configuration script to configure a cloud-hosted VM running a TCP Proxy.
- `datamigration.projects.locations.privateConnections.get` — `GET /v1/{name}`: Gets details of a single private connection.
- `datamigration.projects.locations.privateConnections.delete` — `DELETE /v1/{name}`: Deletes a single Database Migration Service private connection.
- `datamigration.projects.locations.migrationJobs.patch` — `PATCH /v1/{name}`: Updates the parameters of a single migration job.
- `datamigration.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `datamigration.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `datamigration.projects.locations.conversionWorkspaces.apply` — `POST /v1/{name}:apply`: Applies draft tree onto a specific destination database.
- `datamigration.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `datamigration.projects.locations.conversionWorkspaces.commit` — `POST /v1/{name}:commit`: Marks all the data in the conversion workspace as committed.
- `datamigration.projects.locations.conversionWorkspaces.convert` — `POST /v1/{name}:convert`: Creates a draft tree schema for the destination database.
- `datamigration.projects.locations.migrationJobs.demoteDestination` — `POST /v1/{name}:demoteDestination`: Demotes the destination database to become a read replica of the source.
- `datamigration.projects.locations.fetchStaticIps` — `GET /v1/{name}:fetchStaticIps`: Fetches a set of static IP addresses that need to be allowlisted by the customer when using the…
- `datamigration.projects.locations.migrationJobs.promote` — `POST /v1/{name}:promote`: Promote a migration job, stopping replication to the destination and promoting the destination to…
- `datamigration.projects.locations.migrationJobs.restart` — `POST /v1/{name}:restart`: Restart a stopped or failed migration job, resetting the destination instance to its original…
- `datamigration.projects.locations.migrationJobs.resume` — `POST /v1/{name}:resume`: Resume a migration job that is currently stopped and is resumable (was stopped during CDC phase).
- `datamigration.projects.locations.conversionWorkspaces.rollback` — `POST /v1/{name}:rollback`: Rolls back a conversion workspace to the last committed snapshot.
- `datamigration.projects.locations.conversionWorkspaces.seed` — `POST /v1/{name}:seed`: Imports a snapshot of the source database into the conversion workspace.
- `datamigration.projects.locations.migrationJobs.start` — `POST /v1/{name}:start`: Start an already created migration job.
- `datamigration.projects.locations.migrationJobs.stop` — `POST /v1/{name}:stop`: Stops a running migration job.
- `datamigration.projects.locations.migrationJobs.verify` — `POST /v1/{name}:verify`: Verify a migration job, making sure the destination can reach the source and that all…
- `datamigration.projects.locations.connectionProfiles.list` — `GET /v1/{parent}/connectionProfiles`: Retrieves a list of all connection profiles in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-datamigration-v1-openapi/`.
