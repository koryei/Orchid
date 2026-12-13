---
name: apisguru-apis-amazonaws-com-codebuild-2016-10-06-openapi
description: Call the AWS CodeBuild API (version 2016-10-06, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codebuild-2016-10-06-openapi. Use when a task mentions AWS CodeBuild or operations such as BatchDeleteBuilds, BatchGetBuildBatches, BatchGetBuilds.
---

# AWS CodeBuild

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CodeBuild API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codebuild-2016-10-06-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codebuild-2016-10-06-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codebuild.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 45 shown)

- `BatchDeleteBuilds` — `POST /#X-Amz-Target=CodeBuild_20161006.BatchDeleteBuilds`: Deletes one or more builds.
- `BatchGetBuildBatches` — `POST /#X-Amz-Target=CodeBuild_20161006.BatchGetBuildBatches`: Retrieves information about one or more batch builds.
- `BatchGetBuilds` — `POST /#X-Amz-Target=CodeBuild_20161006.BatchGetBuilds`: Gets information about one or more builds.
- `BatchGetProjects` — `POST /#X-Amz-Target=CodeBuild_20161006.BatchGetProjects`: Gets information about one or more build projects.
- `BatchGetReportGroups` — `POST /#X-Amz-Target=CodeBuild_20161006.BatchGetReportGroups`: Returns an array of report groups.
- `BatchGetReports` — `POST /#X-Amz-Target=CodeBuild_20161006.BatchGetReports`: Returns an array of reports.
- `CreateProject` — `POST /#X-Amz-Target=CodeBuild_20161006.CreateProject`: Creates a build project.
- `CreateReportGroup` — `POST /#X-Amz-Target=CodeBuild_20161006.CreateReportGroup`: Creates a report group.
- `CreateWebhook` — `POST /#X-Amz-Target=CodeBuild_20161006.CreateWebhook`: For an existing CodeBuild build project that has its source code stored in a GitHub or Bitbucket…
- `DeleteBuildBatch` — `POST /#X-Amz-Target=CodeBuild_20161006.DeleteBuildBatch`: Deletes a batch build.
- `DeleteProject` — `POST /#X-Amz-Target=CodeBuild_20161006.DeleteProject`: Deletes a build project.
- `DeleteReport` — `POST /#X-Amz-Target=CodeBuild_20161006.DeleteReport`: Deletes a report.
- `DeleteReportGroup` — `POST /#X-Amz-Target=CodeBuild_20161006.DeleteReportGroup`: Deletes a report group.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=CodeBuild_20161006.DeleteResourcePolicy`: Deletes a resource policy that is identified by its resource ARN.
- `DeleteSourceCredentials` — `POST /#X-Amz-Target=CodeBuild_20161006.DeleteSourceCredentials`: Deletes a set of GitHub, GitHub Enterprise, or Bitbucket source credentials.
- `DeleteWebhook` — `POST /#X-Amz-Target=CodeBuild_20161006.DeleteWebhook`: For an existing CodeBuild build project that has its source code stored in a GitHub or Bitbucket…
- `DescribeCodeCoverages` — `POST /#X-Amz-Target=CodeBuild_20161006.DescribeCodeCoverages`: Retrieves one or more code coverage reports.
- `DescribeTestCases` — `POST /#X-Amz-Target=CodeBuild_20161006.DescribeTestCases`: Returns a list of details about test cases for a report.
- `GetReportGroupTrend` — `POST /#X-Amz-Target=CodeBuild_20161006.GetReportGroupTrend`: Analyzes and accumulates test report values for the specified test reports.
- `GetResourcePolicy` — `POST /#X-Amz-Target=CodeBuild_20161006.GetResourcePolicy`: Gets a resource policy that is identified by its resource ARN.
- `ImportSourceCredentials` — `POST /#X-Amz-Target=CodeBuild_20161006.ImportSourceCredentials`: Imports the source repository credentials for an CodeBuild project that has its source code stored…
- `InvalidateProjectCache` — `POST /#X-Amz-Target=CodeBuild_20161006.InvalidateProjectCache`: Resets the cache for a project.
- `ListBuildBatches` — `POST /#X-Amz-Target=CodeBuild_20161006.ListBuildBatches`: Retrieves the identifiers of your build batches in the current region.
- `ListBuildBatchesForProject` — `POST /#X-Amz-Target=CodeBuild_20161006.ListBuildBatchesForProject`: Retrieves the identifiers of the build batches for a specific project.
- `ListBuilds` — `POST /#X-Amz-Target=CodeBuild_20161006.ListBuilds`: Gets a list of build IDs, with each build ID representing a single build.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codebuild-2016-10-06-openapi/`.
