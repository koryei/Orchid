---
name: apisguru-apis-amazonaws-com-elasticache-2015-02-02-openapi
description: Call the Amazon ElastiCache API (version 2015-02-02, 130 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elasticache-2015-02-02-openapi. Use when a task mentions Amazon ElastiCache or operations such as GETAddTagsToResource, POSTAddTagsToResource, GETAuthorizeCacheSecurityGroupIngress.
---

# Amazon ElastiCache

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon ElastiCache API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elasticache-2015-02-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elasticache-2015-02-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://elasticache.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 130 shown)

- `GETAddTagsToResource` — `GET /#Action=AddTagsToResource`: A tag is a key-value pair where the key and value are case-sensitive.
- `POSTAddTagsToResource` — `POST /#Action=AddTagsToResource`: A tag is a key-value pair where the key and value are case-sensitive.
- `GETAuthorizeCacheSecurityGroupIngress` — `GET /#Action=AuthorizeCacheSecurityGroupIngress`: Allows network ingress to a cache security group.
- `POSTAuthorizeCacheSecurityGroupIngress` — `POST /#Action=AuthorizeCacheSecurityGroupIngress`: Allows network ingress to a cache security group.
- `GETBatchApplyUpdateAction` — `GET /#Action=BatchApplyUpdateAction`: Apply the service update.
- `POSTBatchApplyUpdateAction` — `POST /#Action=BatchApplyUpdateAction`: Apply the service update.
- `GETBatchStopUpdateAction` — `GET /#Action=BatchStopUpdateAction`: Stop the service update.
- `POSTBatchStopUpdateAction` — `POST /#Action=BatchStopUpdateAction`: Stop the service update.
- `GETCompleteMigration` — `GET /#Action=CompleteMigration`: Complete the migration of data.
- `POSTCompleteMigration` — `POST /#Action=CompleteMigration`: Complete the migration of data.
- `GETCopySnapshot` — `GET /#Action=CopySnapshot`: Makes a copy of an existing snapshot.
- `POSTCopySnapshot` — `POST /#Action=CopySnapshot`: Makes a copy of an existing snapshot.
- `GETCreateCacheCluster` — `GET /#Action=CreateCacheCluster`: Creates a cluster.
- `POSTCreateCacheCluster` — `POST /#Action=CreateCacheCluster`: Creates a cluster.
- `GETCreateCacheParameterGroup` — `GET /#Action=CreateCacheParameterGroup`: Creates a new Amazon ElastiCache cache parameter group.
- `POSTCreateCacheParameterGroup` — `POST /#Action=CreateCacheParameterGroup`: Creates a new Amazon ElastiCache cache parameter group.
- `GETCreateCacheSecurityGroup` — `GET /#Action=CreateCacheSecurityGroup`: Creates a new cache security group.
- `POSTCreateCacheSecurityGroup` — `POST /#Action=CreateCacheSecurityGroup`: Creates a new cache security group.
- `GETCreateCacheSubnetGroup` — `GET /#Action=CreateCacheSubnetGroup`: Creates a new cache subnet group.
- `POSTCreateCacheSubnetGroup` — `POST /#Action=CreateCacheSubnetGroup`: Creates a new cache subnet group.
- `GETCreateGlobalReplicationGroup` — `GET /#Action=CreateGlobalReplicationGroup`: Global Datastore for Redis offers fully managed, fast, reliable and secure cross-region replication.
- `POSTCreateGlobalReplicationGroup` — `POST /#Action=CreateGlobalReplicationGroup`: Global Datastore for Redis offers fully managed, fast, reliable and secure cross-region replication.
- `GETCreateReplicationGroup` — `GET /#Action=CreateReplicationGroup`: Creates a Redis (cluster mode disabled) or a Redis (cluster mode enabled) replication group.
- `POSTCreateReplicationGroup` — `POST /#Action=CreateReplicationGroup`: Creates a Redis (cluster mode disabled) or a Redis (cluster mode enabled) replication group.
- `GETCreateSnapshot` — `GET /#Action=CreateSnapshot`: Creates a copy of an entire cluster or replication group at a specific moment in time.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elasticache-2015-02-02-openapi/`.
