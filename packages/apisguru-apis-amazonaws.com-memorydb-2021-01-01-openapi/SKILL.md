---
name: apisguru-apis-amazonaws-com-memorydb-2021-01-01-openapi
description: Call the Amazon MemoryDB API (version 2021-01-01, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-memorydb-2021-01-01-openapi. Use when a task mentions Amazon MemoryDB or operations such as BatchUpdateCluster, CopySnapshot, CreateACL.
---

# Amazon MemoryDB

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon MemoryDB API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-memorydb-2021-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-memorydb-2021-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://memory-db.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 38 shown)

- `BatchUpdateCluster` — `POST /#X-Amz-Target=AmazonMemoryDB.BatchUpdateCluster`: Apply the service update to a list of clusters supplied.
- `CopySnapshot` — `POST /#X-Amz-Target=AmazonMemoryDB.CopySnapshot`: Makes a copy of an existing snapshot.
- `CreateACL` — `POST /#X-Amz-Target=AmazonMemoryDB.CreateACL`: Creates an Access Control List.
- `CreateCluster` — `POST /#X-Amz-Target=AmazonMemoryDB.CreateCluster`: Creates a cluster.
- `CreateParameterGroup` — `POST /#X-Amz-Target=AmazonMemoryDB.CreateParameterGroup`: Creates a new MemoryDB parameter group.
- `CreateSnapshot` — `POST /#X-Amz-Target=AmazonMemoryDB.CreateSnapshot`: Creates a copy of an entire cluster at a specific moment in time.
- `CreateSubnetGroup` — `POST /#X-Amz-Target=AmazonMemoryDB.CreateSubnetGroup`: Creates a subnet group.
- `CreateUser` — `POST /#X-Amz-Target=AmazonMemoryDB.CreateUser`: Creates a MemoryDB user.
- `DeleteACL` — `POST /#X-Amz-Target=AmazonMemoryDB.DeleteACL`: Deletes an Access Control List.
- `DeleteCluster` — `POST /#X-Amz-Target=AmazonMemoryDB.DeleteCluster`: Deletes a cluster.
- `DeleteParameterGroup` — `POST /#X-Amz-Target=AmazonMemoryDB.DeleteParameterGroup`: Deletes the specified parameter group.
- `DeleteSnapshot` — `POST /#X-Amz-Target=AmazonMemoryDB.DeleteSnapshot`: Deletes an existing snapshot.
- `DeleteSubnetGroup` — `POST /#X-Amz-Target=AmazonMemoryDB.DeleteSubnetGroup`: Deletes a subnet group.
- `DeleteUser` — `POST /#X-Amz-Target=AmazonMemoryDB.DeleteUser`: Deletes a user.
- `DescribeACLs` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeACLs`: Returns a list of ACLs
- `DescribeClusters` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeClusters`: Returns information about all provisioned clusters if no cluster identifier is specified, or about…
- `DescribeEngineVersions` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeEngineVersions`: Returns a list of the available Redis engine versions.
- `DescribeEvents` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeEvents`: Returns events related to clusters, security groups, and parameter groups.
- `DescribeParameterGroups` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeParameterGroups`: Returns a list of parameter group descriptions.
- `DescribeParameters` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeParameters`: Returns the detailed parameter list for a particular parameter group.
- `DescribeReservedNodes` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeReservedNodes`: Returns information about reserved nodes for this account, or about a specified reserved node.
- `DescribeReservedNodesOfferings` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeReservedNodesOfferings`: Lists available reserved node offerings.
- `DescribeServiceUpdates` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeServiceUpdates`: Returns details of the service updates
- `DescribeSnapshots` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeSnapshots`: Returns information about cluster snapshots.
- `DescribeSubnetGroups` — `POST /#X-Amz-Target=AmazonMemoryDB.DescribeSubnetGroups`: Returns a list of subnet group descriptions.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-memorydb-2021-01-01-openapi/`.
