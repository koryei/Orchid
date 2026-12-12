---
name: apisguru-apis-amazonaws-com-resourcegroupstaggingapi-2017-a757c
description: Call the AWS Resource Groups Tagging API API (version 2017-01-26, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-resourcegroupstaggingapi-2017-01-26-openapi. Use when a task mentions AWS Resource Groups Tagging API or operations such as DescribeReportCreation, GetComplianceSummary, GetResources.
---

# AWS Resource Groups Tagging API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Resource Groups Tagging API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-resourcegroupstaggingapi-2017-01-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-resourcegroupstaggingapi-2017-01-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://tagging.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (8)

- `DescribeReportCreation` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.DescribeReportCreation`: Describes the status of the StartReportCreation operation.
- `GetComplianceSummary` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetComplianceSummary`: Returns a table that shows counts of resources that are noncompliant with their tag policies.
- `GetResources` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetResources`: Returns all the tagged or previously tagged resources that are located in the specified Amazon Web…
- `GetTagKeys` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetTagKeys`: Returns all tag keys currently in use in the specified Amazon Web Services Region for the calling…
- `GetTagValues` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.GetTagValues`: Returns all tag values for the specified key that are used in the specified Amazon Web Services…
- `StartReportCreation` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.StartReportCreation`: Generates a report that lists all tagged resources in the accounts across your organization and…
- `TagResources` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.TagResources`: Applies one or more tags to the specified resources.
- `UntagResources` — `POST /#X-Amz-Target=ResourceGroupsTaggingAPI_20170126.UntagResources`: Removes the specified tags from the specified resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-resourcegroupstaggingapi-2017-01-26-openapi/`.
