---
name: apisguru-apis-influxdata-com-2-0-0-openapi
description: Call the Influx OSS API Service API (version 2.0.0, 197 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-influxdata.com-2.0.0-openapi. Use when a task mentions Influx OSS API Service or operations such as GetRoutes, GetAuthorizations, PostAuthorizations.
---

# Influx OSS API Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Influx OSS API Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-influxdata.com-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-influxdata.com-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v2`.
4. Authentication: HTTP Basic (`BasicAuth`).

## Operations (25 of 197 shown)

- `GetRoutes` — `GET /`: List all top level routes
- `GetAuthorizations` — `GET /authorizations`: List all authorizations
- `PostAuthorizations` — `POST /authorizations`: Create an authorization
- `GetAuthorizationsID` — `GET /authorizations/{authID}`: Retrieve an authorization
- `DeleteAuthorizationsID` — `DELETE /authorizations/{authID}`: Delete an authorization
- `PatchAuthorizationsID` — `PATCH /authorizations/{authID}`: Update an authorization to be active or inactive
- `GetBuckets` — `GET /buckets`: List all buckets
- `PostBuckets` — `POST /buckets`: Create a bucket
- `GetBucketsID` — `GET /buckets/{bucketID}`: Retrieve a bucket
- `DeleteBucketsID` — `DELETE /buckets/{bucketID}`: Delete a bucket
- `PatchBucketsID` — `PATCH /buckets/{bucketID}`: Update a bucket
- `GetBucketsIDLabels` — `GET /buckets/{bucketID}/labels`: List all labels for a bucket
- `PostBucketsIDLabels` — `POST /buckets/{bucketID}/labels`: Add a label to a bucket
- `DeleteBucketsIDLabelsID` — `DELETE /buckets/{bucketID}/labels/{labelID}`: Delete a label from a bucket
- `GetBucketsIDMembers` — `GET /buckets/{bucketID}/members`: List all users with member privileges for a bucket
- `PostBucketsIDMembers` — `POST /buckets/{bucketID}/members`: Add a member to a bucket
- `DeleteBucketsIDMembersID` — `DELETE /buckets/{bucketID}/members/{userID}`: Remove a member from a bucket
- `GetBucketsIDOwners` — `GET /buckets/{bucketID}/owners`: List all owners of a bucket
- `PostBucketsIDOwners` — `POST /buckets/{bucketID}/owners`: Add an owner to a bucket
- `DeleteBucketsIDOwnersID` — `DELETE /buckets/{bucketID}/owners/{userID}`: Remove an owner from a bucket
- `GetChecks` — `GET /checks`: List all checks
- `CreateCheck` — `POST /checks`: Add new check
- `GetChecksID` — `GET /checks/{checkID}`: Retrieve a check
- `PutChecksID` — `PUT /checks/{checkID}`: Update a check
- `DeleteChecksID` — `DELETE /checks/{checkID}`: Delete a check

## Verify

Run `bun test` inside `packages/apisguru-apis-influxdata.com-2.0.0-openapi/`.
