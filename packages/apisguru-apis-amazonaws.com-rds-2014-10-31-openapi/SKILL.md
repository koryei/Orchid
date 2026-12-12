---
name: apisguru-apis-amazonaws-com-rds-2014-10-31-openapi
description: Call the Amazon Relational Database Service API (version 2014-10-31, 286 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rds-2014-10-31-openapi. Use when a task mentions Amazon Relational Database Service or operations such as GETAddRoleToDBCluster, POSTAddRoleToDBCluster, GETAddRoleToDBInstance.
---

# Amazon Relational Database Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Relational Database Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-rds-2014-10-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-rds-2014-10-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rds.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 286 shown)

- `GETAddRoleToDBCluster` — `GET /#Action=AddRoleToDBCluster`: Associates an Identity and Access Management (IAM) role with a DB cluster.
- `POSTAddRoleToDBCluster` — `POST /#Action=AddRoleToDBCluster`: Associates an Identity and Access Management (IAM) role with a DB cluster.
- `GETAddRoleToDBInstance` — `GET /#Action=AddRoleToDBInstance`: Associates an Amazon Web Services Identity and Access Management (IAM) role with a DB instance.
- `POSTAddRoleToDBInstance` — `POST /#Action=AddRoleToDBInstance`: Associates an Amazon Web Services Identity and Access Management (IAM) role with a DB instance.
- `GETAddSourceIdentifierToSubscription` — `GET /#Action=AddSourceIdentifierToSubscription`: Adds a source identifier to an existing RDS event notification subscription.
- `POSTAddSourceIdentifierToSubscription` — `POST /#Action=AddSourceIdentifierToSubscription`: Adds a source identifier to an existing RDS event notification subscription.
- `GETAddTagsToResource` — `GET /#Action=AddTagsToResource`: Adds metadata tags to an Amazon RDS resource.
- `POSTAddTagsToResource` — `POST /#Action=AddTagsToResource`: Adds metadata tags to an Amazon RDS resource.
- `GETApplyPendingMaintenanceAction` — `GET /#Action=ApplyPendingMaintenanceAction`: Applies a pending maintenance action to a resource (for example, to a DB instance).
- `POSTApplyPendingMaintenanceAction` — `POST /#Action=ApplyPendingMaintenanceAction`: Applies a pending maintenance action to a resource (for example, to a DB instance).
- `GETAuthorizeDBSecurityGroupIngress` — `GET /#Action=AuthorizeDBSecurityGroupIngress`: Enables ingress to a DBSecurityGroup using one of two forms of authorization.
- `POSTAuthorizeDBSecurityGroupIngress` — `POST /#Action=AuthorizeDBSecurityGroupIngress`: Enables ingress to a DBSecurityGroup using one of two forms of authorization.
- `GETBacktrackDBCluster` — `GET /#Action=BacktrackDBCluster`: Backtracks a DB cluster to a specific time, without creating a new DB cluster.
- `POSTBacktrackDBCluster` — `POST /#Action=BacktrackDBCluster`: Backtracks a DB cluster to a specific time, without creating a new DB cluster.
- `GETCancelExportTask` — `GET /#Action=CancelExportTask`: Cancels an export task in progress that is exporting a snapshot or cluster to Amazon S3.
- `POSTCancelExportTask` — `POST /#Action=CancelExportTask`: Cancels an export task in progress that is exporting a snapshot or cluster to Amazon S3.
- `GETCopyDBClusterParameterGroup` — `GET /#Action=CopyDBClusterParameterGroup`: Copies the specified DB cluster parameter group.
- `POSTCopyDBClusterParameterGroup` — `POST /#Action=CopyDBClusterParameterGroup`: Copies the specified DB cluster parameter group.
- `GETCopyDBClusterSnapshot` — `GET /#Action=CopyDBClusterSnapshot`: Copies a snapshot of a DB cluster.
- `POSTCopyDBClusterSnapshot` — `POST /#Action=CopyDBClusterSnapshot`: Copies a snapshot of a DB cluster.
- `GETCopyDBParameterGroup` — `GET /#Action=CopyDBParameterGroup`: Copies the specified DB parameter group.
- `POSTCopyDBParameterGroup` — `POST /#Action=CopyDBParameterGroup`: Copies the specified DB parameter group.
- `GETCopyDBSnapshot` — `GET /#Action=CopyDBSnapshot`: Copies the specified DB snapshot.
- `POSTCopyDBSnapshot` — `POST /#Action=CopyDBSnapshot`: Copies the specified DB snapshot.
- `GETCopyOptionGroup` — `GET /#Action=CopyOptionGroup`: Copies the specified option group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rds-2014-10-31-openapi/`.
