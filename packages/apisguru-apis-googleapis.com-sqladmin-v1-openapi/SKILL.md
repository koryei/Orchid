---
name: apisguru-apis-googleapis-com-sqladmin-v1-openapi
description: Call the Cloud SQL Admin API API (version v1, 58 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-sqladmin-v1-openapi. Use when a task mentions Cloud SQL Admin API or operations such as sql.flags.list, sql.instances.list, sql.instances.insert.
---

# Cloud SQL Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud SQL Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-sqladmin-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-sqladmin-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sqladmin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 58 shown)

- `sql.flags.list` — `GET /v1/flags`: Lists all available database flags for Cloud SQL instances.
- `sql.instances.list` — `GET /v1/projects/{project}/instances`: Lists instances under a given project.
- `sql.instances.insert` — `POST /v1/projects/{project}/instances`: Creates a new Cloud SQL instance.
- `sql.instances.get` — `GET /v1/projects/{project}/instances/{instance}`: Retrieves a resource containing information about a Cloud SQL instance.
- `sql.instances.update` — `PUT /v1/projects/{project}/instances/{instance}`: Updates settings of a Cloud SQL instance.
- `sql.instances.delete` — `DELETE /v1/projects/{project}/instances/{instance}`: Deletes a Cloud SQL instance.
- `sql.instances.patch` — `PATCH /v1/projects/{project}/instances/{instance}`: Partially updates settings of a Cloud SQL instance by merging the request with the current…
- `sql.instances.addServerCa` — `POST /v1/projects/{project}/instances/{instance}/addServerCa`: Adds a new trusted Certificate Authority (CA) version for the specified instance.
- `sql.backupRuns.list` — `GET /v1/projects/{project}/instances/{instance}/backupRuns`: Lists all backup runs associated with the project or a given instance and configuration in the…
- `sql.backupRuns.insert` — `POST /v1/projects/{project}/instances/{instance}/backupRuns`: Creates a new backup run on demand.
- `sql.backupRuns.get` — `GET /v1/projects/{project}/instances/{instance}/backupRuns/{id}`: Retrieves a resource containing information about a backup run.
- `sql.backupRuns.delete` — `DELETE /v1/projects/{project}/instances/{instance}/backupRuns/{id}`: Deletes the backup taken by a backup run.
- `sql.instances.clone` — `POST /v1/projects/{project}/instances/{instance}/clone`: Creates a Cloud SQL instance as a clone of the source instance.
- `sql.connect.get` — `GET /v1/projects/{project}/instances/{instance}/connectSettings`: Retrieves connect settings about a Cloud SQL instance.
- `sql.sslCerts.createEphemeral` — `POST /v1/projects/{project}/instances/{instance}/createEphemeral`: Generates a short-lived X509 certificate containing the provided public key and signed by a…
- `sql.databases.list` — `GET /v1/projects/{project}/instances/{instance}/databases`: Lists databases in the specified Cloud SQL instance.
- `sql.databases.insert` — `POST /v1/projects/{project}/instances/{instance}/databases`: Inserts a resource containing information about a database inside a Cloud SQL instance.
- `sql.databases.get` — `GET /v1/projects/{project}/instances/{instance}/databases/{database}`: Retrieves a resource containing information about a database inside a Cloud SQL instance.
- `sql.databases.update` — `PUT /v1/projects/{project}/instances/{instance}/databases/{database}`: Updates a resource containing information about a database inside a Cloud SQL instance.
- `sql.databases.delete` — `DELETE /v1/projects/{project}/instances/{instance}/databases/{database}`: Deletes a database from a Cloud SQL instance.
- `sql.databases.patch` — `PATCH /v1/projects/{project}/instances/{instance}/databases/{database}`: Partially updates a resource containing information about a database inside a Cloud SQL instance.
- `sql.instances.demote` — `POST /v1/projects/{project}/instances/{instance}/demote`: Demotes an existing standalone instance to be a Cloud SQL read replica for an external database…
- `sql.instances.demoteMaster` — `POST /v1/projects/{project}/instances/{instance}/demoteMaster`: Demotes the stand-alone instance to be a Cloud SQL read replica for an external database server.
- `sql.instances.export` — `POST /v1/projects/{project}/instances/{instance}/export`: Exports data from a Cloud SQL instance to a Cloud Storage bucket as a SQL dump or CSV file.
- `sql.instances.failover` — `POST /v1/projects/{project}/instances/{instance}/failover`: Initiates a manual failover of a high availability (HA) primary instance to a standby instance…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-sqladmin-v1-openapi/`.
