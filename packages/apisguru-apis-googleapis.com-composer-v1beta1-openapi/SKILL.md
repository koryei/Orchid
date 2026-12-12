---
name: apisguru-apis-googleapis-com-composer-v1beta1-openapi
description: Call the Cloud Composer API API (version v1beta1, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-composer-v1beta1-openapi. Use when a task mentions Cloud Composer API or operations such as composer.projects.locations.environments.checkUpgrade, composer.projects.locations.environments.databaseFailover, composer.projects.locations.environments.executeAirflowCommand.
---

# Cloud Composer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Composer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-composer-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-composer-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://composer.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (22)

- `composer.projects.locations.environments.checkUpgrade` — `POST /v1beta1/{environment}:checkUpgrade`: Check if an upgrade operation on the environment will succeed.
- `composer.projects.locations.environments.databaseFailover` — `POST /v1beta1/{environment}:databaseFailover`: Triggers database failover (only for highly resilient environments).
- `composer.projects.locations.environments.executeAirflowCommand` — `POST /v1beta1/{environment}:executeAirflowCommand`: Executes Airflow CLI command.
- `composer.projects.locations.environments.fetchDatabaseProperties` — `GET /v1beta1/{environment}:fetchDatabaseProperties`: Fetches database properties.
- `composer.projects.locations.environments.loadSnapshot` — `POST /v1beta1/{environment}:loadSnapshot`: Loads a snapshot of a Cloud Composer environment.
- `composer.projects.locations.environments.pollAirflowCommand` — `POST /v1beta1/{environment}:pollAirflowCommand`: Polls Airflow CLI command execution and fetches logs.
- `composer.projects.locations.environments.saveSnapshot` — `POST /v1beta1/{environment}:saveSnapshot`: Creates a snapshots of a Cloud Composer environment.
- `composer.projects.locations.environments.stopAirflowCommand` — `POST /v1beta1/{environment}:stopAirflowCommand`: Stops Airflow CLI command execution.
- `composer.projects.locations.operations.get` — `GET /v1beta1/{name}`: Gets the latest state of a long-running operation.
- `composer.projects.locations.environments.userWorkloadsSecrets.update` — `PUT /v1beta1/{name}`: Updates a user workloads Secret.
- `composer.projects.locations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `composer.projects.locations.environments.patch` — `PATCH /v1beta1/{name}`: Update an environment.
- `composer.projects.locations.operations.list` — `GET /v1beta1/{name}/operations`: Lists operations that match the specified filter in the request.
- `composer.projects.locations.environments.restartWebServer` — `POST /v1beta1/{name}:restartWebServer`: Restart Airflow web server.
- `composer.projects.locations.environments.list` — `GET /v1beta1/{parent}/environments`: List environments.
- `composer.projects.locations.environments.create` — `POST /v1beta1/{parent}/environments`: Create a new environment.
- `composer.projects.locations.imageVersions.list` — `GET /v1beta1/{parent}/imageVersions`: List ImageVersions for provided location.
- `composer.projects.locations.environments.userWorkloadsConfigMaps.list` — `GET /v1beta1/{parent}/userWorkloadsConfigMaps`: Lists user workloads ConfigMaps.
- `composer.projects.locations.environments.userWorkloadsConfigMaps.create` — `POST /v1beta1/{parent}/userWorkloadsConfigMaps`: Creates a user workloads ConfigMap.
- `composer.projects.locations.environments.userWorkloadsSecrets.list` — `GET /v1beta1/{parent}/userWorkloadsSecrets`: Lists user workloads Secrets.
- `composer.projects.locations.environments.userWorkloadsSecrets.create` — `POST /v1beta1/{parent}/userWorkloadsSecrets`: Creates a user workloads Secret.
- `composer.projects.locations.environments.workloads.list` — `GET /v1beta1/{parent}/workloads`: Lists workloads in a Cloud Composer environment.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-composer-v1beta1-openapi/`.
