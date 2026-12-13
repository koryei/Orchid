---
name: apisguru-apis-amazonaws-com-lakeformation-2017-03-31-openapi
description: Call the AWS Lake Formation API (version 2017-03-31, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lakeformation-2017-03-31-openapi. Use when a task mentions AWS Lake Formation or operations such as AddLFTagsToResource, AssumeDecoratedRoleWithSAML, BatchGrantPermissions.
---

# AWS Lake Formation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Lake Formation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lakeformation-2017-03-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lakeformation-2017-03-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://lakeformation.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 47 shown)

- `AddLFTagsToResource` — `POST /AddLFTagsToResource`: Attaches one or more LF-tags to an existing resource.
- `AssumeDecoratedRoleWithSAML` — `POST /AssumeDecoratedRoleWithSAML`: Allows a caller to assume an IAM role decorated as the SAML user specified in the SAML assertion…
- `BatchGrantPermissions` — `POST /BatchGrantPermissions`: Batch operation to grant permissions to the principal.
- `BatchRevokePermissions` — `POST /BatchRevokePermissions`: Batch operation to revoke permissions from the principal.
- `CancelTransaction` — `POST /CancelTransaction`: Attempts to cancel the specified transaction.
- `CommitTransaction` — `POST /CommitTransaction`: Attempts to commit the specified transaction.
- `CreateDataCellsFilter` — `POST /CreateDataCellsFilter`: Creates a data cell filter to allow one to grant access to certain columns on certain rows.
- `CreateLFTag` — `POST /CreateLFTag`: Creates an LF-tag with the specified name and values.
- `DeleteDataCellsFilter` — `POST /DeleteDataCellsFilter`: Deletes a data cell filter.
- `DeleteLFTag` — `POST /DeleteLFTag`: Deletes the specified LF-tag given a key name.
- `DeleteObjectsOnCancel` — `POST /DeleteObjectsOnCancel`: For a specific governed table, provides a list of Amazon S3 objects that will be written during…
- `DeregisterResource` — `POST /DeregisterResource`: Deregisters the resource as managed by the Data Catalog.
- `DescribeResource` — `POST /DescribeResource`: Retrieves the current data access role for the given resource registered in Lake Formation.
- `DescribeTransaction` — `POST /DescribeTransaction`: Returns the details of a single transaction.
- `ExtendTransaction` — `POST /ExtendTransaction`: Indicates to the service that the specified transaction is still active and should not be treated…
- `GetDataCellsFilter` — `POST /GetDataCellsFilter`: Returns a data cells filter.
- `GetDataLakeSettings` — `POST /GetDataLakeSettings`: Retrieves the list of the data lake administrators of a Lake Formation-managed data lake.
- `GetEffectivePermissionsForPath` — `POST /GetEffectivePermissionsForPath`: Returns the Lake Formation permissions for a specified table or database resource located at a…
- `GetLFTag` — `POST /GetLFTag`: Returns an LF-tag definition.
- `GetQueryState` — `POST /GetQueryState`: Returns the state of a query previously submitted.
- `GetQueryStatistics` — `POST /GetQueryStatistics`: Retrieves statistics on the planning and execution of a query.
- `GetResourceLFTags` — `POST /GetResourceLFTags`: Returns the LF-tags applied to a resource.
- `GetTableObjects` — `POST /GetTableObjects`: Returns the set of Amazon S3 objects that make up the specified governed table.
- `GetTemporaryGluePartitionCredentials` — `POST /GetTemporaryGluePartitionCredentials`: This API is identical to GetTemporaryTableCredentials except that this is used when the target…
- `GetTemporaryGlueTableCredentials` — `POST /GetTemporaryGlueTableCredentials`: Allows a caller in a secure environment to assume a role with permission to access Amazon S3.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lakeformation-2017-03-31-openapi/`.
