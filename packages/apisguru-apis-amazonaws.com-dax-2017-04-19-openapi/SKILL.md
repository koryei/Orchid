---
name: apisguru-apis-amazonaws-com-dax-2017-04-19-openapi
description: Call the Amazon DynamoDB Accelerator (DAX) API (version 2017-04-19, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-dax-2017-04-19-openapi. Use when a task mentions Amazon DynamoDB Accelerator (DAX) or operations such as CreateCluster, CreateParameterGroup, CreateSubnetGroup.
---

# Amazon DynamoDB Accelerator (DAX)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon DynamoDB Accelerator (DAX) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-dax-2017-04-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-dax-2017-04-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dax.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (21)

- `CreateCluster` — `POST /#X-Amz-Target=AmazonDAXV3.CreateCluster`: Creates a DAX cluster.
- `CreateParameterGroup` — `POST /#X-Amz-Target=AmazonDAXV3.CreateParameterGroup`: Creates a new parameter group.
- `CreateSubnetGroup` — `POST /#X-Amz-Target=AmazonDAXV3.CreateSubnetGroup`: Creates a new subnet group.
- `DecreaseReplicationFactor` — `POST /#X-Amz-Target=AmazonDAXV3.DecreaseReplicationFactor`: Removes one or more nodes from a DAX cluster.
- `DeleteCluster` — `POST /#X-Amz-Target=AmazonDAXV3.DeleteCluster`: Deletes a previously provisioned DAX cluster.
- `DeleteParameterGroup` — `POST /#X-Amz-Target=AmazonDAXV3.DeleteParameterGroup`: Deletes the specified parameter group.
- `DeleteSubnetGroup` — `POST /#X-Amz-Target=AmazonDAXV3.DeleteSubnetGroup`: Deletes a subnet group.
- `DescribeClusters` — `POST /#X-Amz-Target=AmazonDAXV3.DescribeClusters`: Returns information about all provisioned DAX clusters if no cluster identifier is specified, or…
- `DescribeDefaultParameters` — `POST /#X-Amz-Target=AmazonDAXV3.DescribeDefaultParameters`: Returns the default system parameter information for the DAX caching software.
- `DescribeEvents` — `POST /#X-Amz-Target=AmazonDAXV3.DescribeEvents`: Returns events related to DAX clusters and parameter groups.
- `DescribeParameterGroups` — `POST /#X-Amz-Target=AmazonDAXV3.DescribeParameterGroups`: Returns a list of parameter group descriptions.
- `DescribeParameters` — `POST /#X-Amz-Target=AmazonDAXV3.DescribeParameters`: Returns the detailed parameter list for a particular parameter group.
- `DescribeSubnetGroups` — `POST /#X-Amz-Target=AmazonDAXV3.DescribeSubnetGroups`: Returns a list of subnet group descriptions.
- `IncreaseReplicationFactor` — `POST /#X-Amz-Target=AmazonDAXV3.IncreaseReplicationFactor`: Adds one or more nodes to a DAX cluster.
- `ListTags` — `POST /#X-Amz-Target=AmazonDAXV3.ListTags`: List all of the tags for a DAX cluster.
- `RebootNode` — `POST /#X-Amz-Target=AmazonDAXV3.RebootNode`: Reboots a single node of a DAX cluster.
- `TagResource` — `POST /#X-Amz-Target=AmazonDAXV3.TagResource`: Associates a set of tags with a DAX resource.
- `UntagResource` — `POST /#X-Amz-Target=AmazonDAXV3.UntagResource`: Removes the association of tags from a DAX resource.
- `UpdateCluster` — `POST /#X-Amz-Target=AmazonDAXV3.UpdateCluster`: Modifies the settings for a DAX cluster.
- `UpdateParameterGroup` — `POST /#X-Amz-Target=AmazonDAXV3.UpdateParameterGroup`: Modifies the parameters of a parameter group.
- `UpdateSubnetGroup` — `POST /#X-Amz-Target=AmazonDAXV3.UpdateSubnetGroup`: Modifies an existing subnet group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-dax-2017-04-19-openapi/`.
