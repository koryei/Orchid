---
name: apisguru-apis-amazonaws-com-finspace-2021-03-12-openapi
description: Call the FinSpace User Environment Management service API (version 2021-03-12, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi. Use when a task mentions FinSpace User Environment Management service or operations such as ListEnvironments, CreateEnvironment, ListKxChangesets.
---

# FinSpace User Environment Management service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FinSpace User Environment Management service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://finspace.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 34 shown)

- `ListEnvironments` — `GET /environment`: A list of all of your FinSpace environments.
- `CreateEnvironment` — `POST /environment`: Create a new FinSpace environment.
- `ListKxChangesets` — `GET /kx/environments/{environmentId}/databases/{databaseName}/changesets`: Returns a list of all the changesets for a database.
- `CreateKxChangeset` — `POST /kx/environments/{environmentId}/databases/{databaseName}/changesets`: Creates a changeset for a kdb database.
- `ListKxClusters` — `GET /kx/environments/{environmentId}/clusters`: Returns a list of clusters.
- `CreateKxCluster` — `POST /kx/environments/{environmentId}/clusters`: Creates a new kdb cluster.
- `ListKxDatabases` — `GET /kx/environments/{environmentId}/databases`: Returns a list of all the databases in the kdb environment.
- `CreateKxDatabase` — `POST /kx/environments/{environmentId}/databases`: Creates a new kdb database in the environment.
- `ListKxEnvironments` — `GET /kx/environments`: Returns a list of kdb environments created in an account.
- `CreateKxEnvironment` — `POST /kx/environments`: Creates a managed kdb environment for the account.
- `ListKxUsers` — `GET /kx/environments/{environmentId}/users`: Lists all the users in a kdb environment.
- `CreateKxUser` — `POST /kx/environments/{environmentId}/users`: Creates a user in FinSpace kdb environment with an associated IAM role.
- `GetEnvironment` — `GET /environment/{environmentId}`: Returns the FinSpace environment object.
- `UpdateEnvironment` — `PUT /environment/{environmentId}`: Update your FinSpace environment.
- `DeleteEnvironment` — `DELETE /environment/{environmentId}`: Delete an FinSpace environment.
- `GetKxCluster` — `GET /kx/environments/{environmentId}/clusters/{clusterName}`: Retrieves information about a kdb cluster.
- `DeleteKxCluster` — `DELETE /kx/environments/{environmentId}/clusters/{clusterName}`: Deletes a kdb cluster.
- `DeleteKxDatabase` — `DELETE /kx/environments/{environmentId}/databases/{databaseName}#clientToken`: Deletes the specified database and all of its associated data.
- `GetKxEnvironment` — `GET /kx/environments/{environmentId}`: Retrieves all the information for the specified kdb environment.
- `UpdateKxEnvironment` — `PUT /kx/environments/{environmentId}`: Updates information for the given kdb environment.
- `DeleteKxEnvironment` — `DELETE /kx/environments/{environmentId}`: Deletes the kdb environment.
- `GetKxUser` — `GET /kx/environments/{environmentId}/users/{userName}`: Retrieves information about the specified kdb user.
- `UpdateKxUser` — `PUT /kx/environments/{environmentId}/users/{userName}`: Updates the user details.
- `DeleteKxUser` — `DELETE /kx/environments/{environmentId}/users/{userName}`: Deletes a user in the specified kdb environment.
- `GetKxChangeset` — `GET /kx/environments/{environmentId}/databases/{databaseName}/changesets/{changesetId}`: Returns information about a kdb changeset.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi/`.
