---
name: apisguru-apis-amazonaws-com-docdb-elastic-2022-11-28-openapi
description: Call the Amazon DocumentDB Elastic Clusters API (version 2022-11-28, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-docdb-elastic-2022-11-28-openapi. Use when a task mentions Amazon DocumentDB Elastic Clusters or operations such as CreateCluster, CreateClusterSnapshot, GetCluster.
---

# Amazon DocumentDB Elastic Clusters

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon DocumentDB Elastic Clusters API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-docdb-elastic-2022-11-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-docdb-elastic-2022-11-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://docdb-elastic.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CreateCluster` — `POST /cluster`: Creates a new Elastic DocumentDB cluster and returns its Cluster structure.
- `CreateClusterSnapshot` — `POST /cluster-snapshot`: Creates a snapshot of a cluster.
- `GetCluster` — `GET /cluster/{clusterArn}`: Returns information about a specific Elastic DocumentDB cluster.
- `UpdateCluster` — `PUT /cluster/{clusterArn}`: Modifies a Elastic DocumentDB cluster.
- `DeleteCluster` — `DELETE /cluster/{clusterArn}`: Delete a Elastic DocumentDB cluster.
- `GetClusterSnapshot` — `GET /cluster-snapshot/{snapshotArn}`: Returns information about a specific Elastic DocumentDB snapshot
- `DeleteClusterSnapshot` — `DELETE /cluster-snapshot/{snapshotArn}`: Delete a Elastic DocumentDB snapshot.
- `ListClusterSnapshots` — `GET /cluster-snapshots`: Returns information about Elastic DocumentDB snapshots for a specified cluster.
- `ListClusters` — `GET /clusters`: Returns information about provisioned Elastic DocumentDB clusters.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists all tags on a Elastic DocumentDB resource
- `TagResource` — `POST /tags/{resourceArn}`: Adds metadata tags to a Elastic DocumentDB resource
- `RestoreClusterFromSnapshot` — `POST /cluster-snapshot/{snapshotArn}/restore`: Restores a Elastic DocumentDB cluster from a snapshot.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes metadata tags to a Elastic DocumentDB resource

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-docdb-elastic-2022-11-28-openapi/`.
