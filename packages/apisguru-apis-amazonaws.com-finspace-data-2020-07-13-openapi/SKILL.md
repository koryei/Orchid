---
name: apisguru-apis-amazonaws-com-finspace-data-2020-07-13-openapi
description: Call the FinSpace Public API API (version 2020-07-13, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-finspace-data-2020-07-13-openapi. Use when a task mentions FinSpace Public API or operations such as AssociateUserToPermissionGroup, DisassociateUserFromPermissionGroup, ListChangesets.
---

# FinSpace Public API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FinSpace Public API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-finspace-data-2020-07-13-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-finspace-data-2020-07-13-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://finspace-api.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `AssociateUserToPermissionGroup` — `POST /permission-group/{permissionGroupId}/users/{userId}`: Adds a user account to a permission group to grant permissions for actions a user can perform in…
- `DisassociateUserFromPermissionGroup` — `DELETE /permission-group/{permissionGroupId}/users/{userId}`: Removes a user account from a permission group.
- `ListChangesets` — `GET /datasets/{datasetId}/changesetsv2`: Lists the FinSpace Changesets for a Dataset.
- `CreateChangeset` — `POST /datasets/{datasetId}/changesetsv2`: Creates a new Changeset in a FinSpace Dataset.
- `ListDataViews` — `GET /datasets/{datasetId}/dataviewsv2`: Lists all available Dataviews for a Dataset.
- `CreateDataView` — `POST /datasets/{datasetId}/dataviewsv2`: Creates a Dataview for a Dataset.
- `ListDatasets` — `GET /datasetsv2`: Lists all of the active Datasets that a user has access to.
- `CreateDataset` — `POST /datasetsv2`: Creates a new FinSpace Dataset.
- `CreatePermissionGroup` — `POST /permission-group`: Creates a group of permissions for various actions that a user can perform in FinSpace.
- `CreateUser` — `POST /user`: Creates a new user in FinSpace.
- `GetDataset` — `GET /datasetsv2/{datasetId}`: Returns information about a Dataset.
- `UpdateDataset` — `PUT /datasetsv2/{datasetId}`: Updates a FinSpace Dataset.
- `DeleteDataset` — `DELETE /datasetsv2/{datasetId}`: Deletes a FinSpace Dataset.
- `GetPermissionGroup` — `GET /permission-group/{permissionGroupId}`: Retrieves the details of a specific permission group.
- `UpdatePermissionGroup` — `PUT /permission-group/{permissionGroupId}`: Modifies the details of a permission group.
- `DeletePermissionGroup` — `DELETE /permission-group/{permissionGroupId}`: Deletes a permission group.
- `DisableUser` — `POST /user/{userId}/disable`: Denies access to the FinSpace web application and API for the specified user.
- `EnableUser` — `POST /user/{userId}/enable`: Allows the specified user to access the FinSpace web application and API.
- `GetChangeset` — `GET /datasets/{datasetId}/changesetsv2/{changesetId}`: Get information about a Changeset.
- `UpdateChangeset` — `PUT /datasets/{datasetId}/changesetsv2/{changesetId}`: Updates a FinSpace Changeset.
- `GetDataView` — `GET /datasets/{datasetId}/dataviewsv2/{dataviewId}`: Gets information about a Dataview.
- `GetExternalDataViewAccessDetails` — `POST /datasets/{datasetId}/dataviewsv2/{dataviewId}/external-access-details`: Returns the credentials to access the external Dataview from an S3 location.
- `GetProgrammaticAccessCredentials` — `GET /credentials/programmatic#environmentId`: Request programmatic credentials to use with FinSpace SDK.
- `GetUser` — `GET /user/{userId}`: Retrieves details for a specific user.
- `UpdateUser` — `PUT /user/{userId}`: Modifies the details of the specified user account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-finspace-data-2020-07-13-openapi/`.
