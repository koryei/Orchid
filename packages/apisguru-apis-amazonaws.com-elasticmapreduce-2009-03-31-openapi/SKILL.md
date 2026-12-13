---
name: apisguru-apis-amazonaws-com-elasticmapreduce-2009-03-31-openapi
description: Call the Amazon EMR API (version 2009-03-31, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elasticmapreduce-2009-03-31-openapi. Use when a task mentions Amazon EMR or operations such as AddInstanceFleet, AddInstanceGroups, AddJobFlowSteps.
---

# Amazon EMR

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon EMR API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elasticmapreduce-2009-03-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elasticmapreduce-2009-03-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://elasticmapreduce.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 54 shown)

- `AddInstanceFleet` — `POST /#X-Amz-Target=ElasticMapReduce.AddInstanceFleet`: Adds an instance fleet to a running cluster.
- `AddInstanceGroups` — `POST /#X-Amz-Target=ElasticMapReduce.AddInstanceGroups`: Adds one or more instance groups to a running cluster.
- `AddJobFlowSteps` — `POST /#X-Amz-Target=ElasticMapReduce.AddJobFlowSteps`: AddJobFlowSteps adds new steps to a running cluster.
- `AddTags` — `POST /#X-Amz-Target=ElasticMapReduce.AddTags`: Adds tags to an Amazon EMR resource, such as a cluster or an Amazon EMR Studio.
- `CancelSteps` — `POST /#X-Amz-Target=ElasticMapReduce.CancelSteps`: Cancels a pending step or steps in a running cluster.
- `CreateSecurityConfiguration` — `POST /#X-Amz-Target=ElasticMapReduce.CreateSecurityConfiguration`: Creates a security configuration, which is stored in the service and can be specified when a…
- `CreateStudio` — `POST /#X-Amz-Target=ElasticMapReduce.CreateStudio`: Creates a new Amazon EMR Studio.
- `CreateStudioSessionMapping` — `POST /#X-Amz-Target=ElasticMapReduce.CreateStudioSessionMapping`: Maps a user or group to the Amazon EMR Studio specified by StudioId , and applies a session policy…
- `DeleteSecurityConfiguration` — `POST /#X-Amz-Target=ElasticMapReduce.DeleteSecurityConfiguration`: Deletes a security configuration.
- `DeleteStudio` — `POST /#X-Amz-Target=ElasticMapReduce.DeleteStudio`: Removes an Amazon EMR Studio from the Studio metadata store.
- `DeleteStudioSessionMapping` — `POST /#X-Amz-Target=ElasticMapReduce.DeleteStudioSessionMapping`: Removes a user or group from an Amazon EMR Studio.
- `DescribeCluster` — `POST /#X-Amz-Target=ElasticMapReduce.DescribeCluster`: Provides cluster-level details including status, hardware and software configuration, VPC…
- `DescribeJobFlows` — `POST /#X-Amz-Target=ElasticMapReduce.DescribeJobFlows`: This API is no longer supported and will eventually be removed.
- `DescribeNotebookExecution` — `POST /#X-Amz-Target=ElasticMapReduce.DescribeNotebookExecution`: Provides details of a notebook execution.
- `DescribeReleaseLabel` — `POST /#X-Amz-Target=ElasticMapReduce.DescribeReleaseLabel`: Provides Amazon EMR release label details, such as the releases available the Region where the API…
- `DescribeSecurityConfiguration` — `POST /#X-Amz-Target=ElasticMapReduce.DescribeSecurityConfiguration`: Provides the details of a security configuration by returning the configuration JSON.
- `DescribeStep` — `POST /#X-Amz-Target=ElasticMapReduce.DescribeStep`: Provides more detail about the cluster step.
- `DescribeStudio` — `POST /#X-Amz-Target=ElasticMapReduce.DescribeStudio`: Returns details for the specified Amazon EMR Studio including ID, Name, VPC, Studio access URL…
- `GetAutoTerminationPolicy` — `POST /#X-Amz-Target=ElasticMapReduce.GetAutoTerminationPolicy`: Returns the auto-termination policy for an Amazon EMR cluster.
- `GetBlockPublicAccessConfiguration` — `POST /#X-Amz-Target=ElasticMapReduce.GetBlockPublicAccessConfiguration`: Returns the Amazon EMR block public access configuration for your Amazon Web Services account in…
- `GetClusterSessionCredentials` — `POST /#X-Amz-Target=ElasticMapReduce.GetClusterSessionCredentials`: Provides temporary, HTTP basic credentials that are associated with a given runtime IAM role and…
- `GetManagedScalingPolicy` — `POST /#X-Amz-Target=ElasticMapReduce.GetManagedScalingPolicy`: Fetches the attached managed scaling policy for an Amazon EMR cluster.
- `GetStudioSessionMapping` — `POST /#X-Amz-Target=ElasticMapReduce.GetStudioSessionMapping`: Fetches mapping details for the specified Amazon EMR Studio and identity (user or group).
- `ListBootstrapActions` — `POST /#X-Amz-Target=ElasticMapReduce.ListBootstrapActions`: Provides information about the bootstrap actions associated with a cluster.
- `ListClusters` — `POST /#X-Amz-Target=ElasticMapReduce.ListClusters`: Provides the status of all clusters visible to this Amazon Web Services account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elasticmapreduce-2009-03-31-openapi/`.
