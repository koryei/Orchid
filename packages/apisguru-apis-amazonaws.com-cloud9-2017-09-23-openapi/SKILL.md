---
name: apisguru-apis-amazonaws-com-cloud9-2017-09-23-openapi
description: Call the AWS Cloud9 API (version 2017-09-23, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloud9-2017-09-23-openapi. Use when a task mentions AWS Cloud9 or operations such as CreateEnvironmentEC2, CreateEnvironmentMembership, DeleteEnvironment.
---

# AWS Cloud9

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Cloud9 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloud9-2017-09-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloud9-2017-09-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloud9.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (13)

- `CreateEnvironmentEC2` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.CreateEnvironmentEC2`: Creates an Cloud9 development environment, launches an Amazon Elastic Compute Cloud (Amazon EC2)…
- `CreateEnvironmentMembership` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.CreateEnvironmentMembership`: Adds an environment member to an Cloud9 development environment.
- `DeleteEnvironment` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.DeleteEnvironment`: Deletes an Cloud9 development environment.
- `DeleteEnvironmentMembership` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.DeleteEnvironmentMembership`: Deletes an environment member from a development environment.
- `DescribeEnvironmentMemberships` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.DescribeEnvironmentMemberships`: Gets information about environment members for an Cloud9 development environment.
- `DescribeEnvironmentStatus` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.DescribeEnvironmentStatus`: Gets status information for an Cloud9 development environment.
- `DescribeEnvironments` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.DescribeEnvironments`: Gets information about Cloud9 development environments.
- `ListEnvironments` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.ListEnvironments`: Gets a list of Cloud9 development environment identifiers.
- `ListTagsForResource` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.ListTagsForResource`: Gets a list of the tags associated with an Cloud9 development environment.
- `TagResource` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.TagResource`: Adds tags to an Cloud9 development environment.
- `UntagResource` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.UntagResource`: Removes tags from an Cloud9 development environment.
- `UpdateEnvironment` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.UpdateEnvironment`: Changes the settings of an existing Cloud9 development environment.
- `UpdateEnvironmentMembership` — `POST /#X-Amz-Target=AWSCloud9WorkspaceManagementService.UpdateEnvironmentMembership`: Changes the settings of an existing environment member for an Cloud9 development environment.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloud9-2017-09-23-openapi/`.
