---
name: apisguru-apis-amazonaws-com-neptune-2014-10-31-openapi
description: Call the Amazon Neptune API (version 2014-10-31, 138 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-neptune-2014-10-31-openapi. Use when a task mentions Amazon Neptune or operations such as GETAddRoleToDBCluster, POSTAddRoleToDBCluster, GETAddSourceIdentifierToSubscription.
---

# Amazon Neptune

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Neptune API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-neptune-2014-10-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-neptune-2014-10-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rds.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 138 shown)

- `GETAddRoleToDBCluster` — `GET /#Action=AddRoleToDBCluster`: Associates an Identity and Access Management (IAM) role with an Neptune DB cluster.
- `POSTAddRoleToDBCluster` — `POST /#Action=AddRoleToDBCluster`: Associates an Identity and Access Management (IAM) role with an Neptune DB cluster.
- `GETAddSourceIdentifierToSubscription` — `GET /#Action=AddSourceIdentifierToSubscription`: Adds a source identifier to an existing event notification subscription.
- `POSTAddSourceIdentifierToSubscription` — `POST /#Action=AddSourceIdentifierToSubscription`: Adds a source identifier to an existing event notification subscription.
- `GETAddTagsToResource` — `GET /#Action=AddTagsToResource`: Adds metadata tags to an Amazon Neptune resource.
- `POSTAddTagsToResource` — `POST /#Action=AddTagsToResource`: Adds metadata tags to an Amazon Neptune resource.
- `GETApplyPendingMaintenanceAction` — `GET /#Action=ApplyPendingMaintenanceAction`: Applies a pending maintenance action to a resource (for example, to a DB instance).
- `POSTApplyPendingMaintenanceAction` — `POST /#Action=ApplyPendingMaintenanceAction`: Applies a pending maintenance action to a resource (for example, to a DB instance).
- `GETCopyDBClusterParameterGroup` — `GET /#Action=CopyDBClusterParameterGroup`: Copies the specified DB cluster parameter group.
- `POSTCopyDBClusterParameterGroup` — `POST /#Action=CopyDBClusterParameterGroup`: Copies the specified DB cluster parameter group.
- `GETCopyDBClusterSnapshot` — `GET /#Action=CopyDBClusterSnapshot`: Copies a snapshot of a DB cluster.
- `POSTCopyDBClusterSnapshot` — `POST /#Action=CopyDBClusterSnapshot`: Copies a snapshot of a DB cluster.
- `GETCopyDBParameterGroup` — `GET /#Action=CopyDBParameterGroup`: Copies the specified DB parameter group.
- `POSTCopyDBParameterGroup` — `POST /#Action=CopyDBParameterGroup`: Copies the specified DB parameter group.
- `GETCreateDBCluster` — `GET /#Action=CreateDBCluster`: Creates a new Amazon Neptune DB cluster.
- `POSTCreateDBCluster` — `POST /#Action=CreateDBCluster`: Creates a new Amazon Neptune DB cluster.
- `GETCreateDBClusterEndpoint` — `GET /#Action=CreateDBClusterEndpoint`: Creates a new custom endpoint and associates it with an Amazon Neptune DB cluster.
- `POSTCreateDBClusterEndpoint` — `POST /#Action=CreateDBClusterEndpoint`: Creates a new custom endpoint and associates it with an Amazon Neptune DB cluster.
- `GETCreateDBClusterParameterGroup` — `GET /#Action=CreateDBClusterParameterGroup`: Creates a new DB cluster parameter group.
- `POSTCreateDBClusterParameterGroup` — `POST /#Action=CreateDBClusterParameterGroup`: Creates a new DB cluster parameter group.
- `GETCreateDBClusterSnapshot` — `GET /#Action=CreateDBClusterSnapshot`: Creates a snapshot of a DB cluster.
- `POSTCreateDBClusterSnapshot` — `POST /#Action=CreateDBClusterSnapshot`: Creates a snapshot of a DB cluster.
- `GETCreateDBInstance` — `GET /#Action=CreateDBInstance`: Creates a new DB instance.
- `POSTCreateDBInstance` — `POST /#Action=CreateDBInstance`: Creates a new DB instance.
- `GETCreateDBParameterGroup` — `GET /#Action=CreateDBParameterGroup`: Creates a new DB parameter group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-neptune-2014-10-31-openapi/`.
