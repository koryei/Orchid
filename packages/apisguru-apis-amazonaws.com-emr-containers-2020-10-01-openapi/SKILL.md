---
name: apisguru-apis-amazonaws-com-emr-containers-2020-10-01-openapi
description: Call the Amazon EMR Containers API (version 2020-10-01, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-emr-containers-2020-10-01-openapi. Use when a task mentions Amazon EMR Containers or operations such as DescribeJobRun, CancelJobRun, ListJobTemplates.
---

# Amazon EMR Containers

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon EMR Containers API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-emr-containers-2020-10-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-emr-containers-2020-10-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://emr-containers.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (20)

- `DescribeJobRun` — `GET /virtualclusters/{virtualClusterId}/jobruns/{jobRunId}`: Displays detailed information about a job run.
- `CancelJobRun` — `DELETE /virtualclusters/{virtualClusterId}/jobruns/{jobRunId}`: Cancels a job run.
- `ListJobTemplates` — `GET /jobtemplates`: Lists job templates based on a set of parameters.
- `CreateJobTemplate` — `POST /jobtemplates`: Creates a job template.
- `ListManagedEndpoints` — `GET /virtualclusters/{virtualClusterId}/endpoints`: Lists managed endpoints based on a set of parameters.
- `CreateManagedEndpoint` — `POST /virtualclusters/{virtualClusterId}/endpoints`: Creates a managed endpoint.
- `ListVirtualClusters` — `GET /virtualclusters`: Lists information about the specified virtual cluster.
- `CreateVirtualCluster` — `POST /virtualclusters`: Creates a virtual cluster.
- `DescribeJobTemplate` — `GET /jobtemplates/{templateId}`: Displays detailed information about a specified job template.
- `DeleteJobTemplate` — `DELETE /jobtemplates/{templateId}`: Deletes a job template.
- `DescribeManagedEndpoint` — `GET /virtualclusters/{virtualClusterId}/endpoints/{endpointId}`: Displays detailed information about a managed endpoint.
- `DeleteManagedEndpoint` — `DELETE /virtualclusters/{virtualClusterId}/endpoints/{endpointId}`: Deletes a managed endpoint.
- `DescribeVirtualCluster` — `GET /virtualclusters/{virtualClusterId}`: Displays detailed information about a specified virtual cluster.
- `DeleteVirtualCluster` — `DELETE /virtualclusters/{virtualClusterId}`: Deletes a virtual cluster.
- `GetManagedEndpointSessionCredentials` — `POST /virtualclusters/{virtualClusterId}/endpoints/{endpointId}/credentials`: Generate a session token to connect to a managed endpoint.
- `ListJobRuns` — `GET /virtualclusters/{virtualClusterId}/jobruns`: Lists job runs based on a set of parameters.
- `StartJobRun` — `POST /virtualclusters/{virtualClusterId}/jobruns`: Starts a job run.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags assigned to the resources.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns tags to resources.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-emr-containers-2020-10-01-openapi/`.
