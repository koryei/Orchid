---
name: apisguru-apis-amazonaws-com-docdb-2014-10-31-openapi
description: Call the Amazon DocumentDB with MongoDB compatibility API (version 2014-10-31, 106 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-docdb-2014-10-31-openapi. Use when a task mentions Amazon DocumentDB with MongoDB compatibility or operations such as GETAddSourceIdentifierToSubscription, POSTAddSourceIdentifierToSubscription, GETAddTagsToResource.
---

# Amazon DocumentDB with MongoDB compatibility

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon DocumentDB with MongoDB compatibility API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-docdb-2014-10-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-docdb-2014-10-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rds.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 106 shown)

- `GETAddSourceIdentifierToSubscription` — `GET /#Action=AddSourceIdentifierToSubscription`: Adds a source identifier to an existing event notification subscription.
- `POSTAddSourceIdentifierToSubscription` — `POST /#Action=AddSourceIdentifierToSubscription`: Adds a source identifier to an existing event notification subscription.
- `GETAddTagsToResource` — `GET /#Action=AddTagsToResource`: Adds metadata tags to an Amazon DocumentDB resource.
- `POSTAddTagsToResource` — `POST /#Action=AddTagsToResource`: Adds metadata tags to an Amazon DocumentDB resource.
- `GETApplyPendingMaintenanceAction` — `GET /#Action=ApplyPendingMaintenanceAction`: Applies a pending maintenance action to a resource (for example, to an Amazon DocumentDB instance).
- `POSTApplyPendingMaintenanceAction` — `POST /#Action=ApplyPendingMaintenanceAction`: Applies a pending maintenance action to a resource (for example, to an Amazon DocumentDB instance).
- `GETCopyDBClusterParameterGroup` — `GET /#Action=CopyDBClusterParameterGroup`: Copies the specified cluster parameter group.
- `POSTCopyDBClusterParameterGroup` — `POST /#Action=CopyDBClusterParameterGroup`: Copies the specified cluster parameter group.
- `GETCopyDBClusterSnapshot` — `GET /#Action=CopyDBClusterSnapshot`: Copies a snapshot of a cluster.
- `POSTCopyDBClusterSnapshot` — `POST /#Action=CopyDBClusterSnapshot`: Copies a snapshot of a cluster.
- `GETCreateDBCluster` — `GET /#Action=CreateDBCluster`: Creates a new Amazon DocumentDB cluster.
- `POSTCreateDBCluster` — `POST /#Action=CreateDBCluster`: Creates a new Amazon DocumentDB cluster.
- `GETCreateDBClusterParameterGroup` — `GET /#Action=CreateDBClusterParameterGroup`: Creates a new cluster parameter group.
- `POSTCreateDBClusterParameterGroup` — `POST /#Action=CreateDBClusterParameterGroup`: Creates a new cluster parameter group.
- `GETCreateDBClusterSnapshot` — `GET /#Action=CreateDBClusterSnapshot`: Creates a snapshot of a cluster.
- `POSTCreateDBClusterSnapshot` — `POST /#Action=CreateDBClusterSnapshot`: Creates a snapshot of a cluster.
- `GETCreateDBInstance` — `GET /#Action=CreateDBInstance`: Creates a new instance.
- `POSTCreateDBInstance` — `POST /#Action=CreateDBInstance`: Creates a new instance.
- `GETCreateDBSubnetGroup` — `GET /#Action=CreateDBSubnetGroup`: Creates a new subnet group.
- `POSTCreateDBSubnetGroup` — `POST /#Action=CreateDBSubnetGroup`: Creates a new subnet group.
- `GETCreateEventSubscription` — `GET /#Action=CreateEventSubscription`: Creates an Amazon DocumentDB event notification subscription.
- `POSTCreateEventSubscription` — `POST /#Action=CreateEventSubscription`: Creates an Amazon DocumentDB event notification subscription.
- `GETCreateGlobalCluster` — `GET /#Action=CreateGlobalCluster`: Creates an Amazon DocumentDB global cluster that can span multiple multiple Amazon Web Services…
- `POSTCreateGlobalCluster` — `POST /#Action=CreateGlobalCluster`: Creates an Amazon DocumentDB global cluster that can span multiple multiple Amazon Web Services…
- `GETDeleteDBCluster` — `GET /#Action=DeleteDBCluster`: Deletes a previously provisioned cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-docdb-2014-10-31-openapi/`.
