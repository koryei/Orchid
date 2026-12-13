---
name: apisguru-apis-amazonaws-com-kendra-ranking-2022-10-19-openapi
description: Call the Amazon Kendra Intelligent Ranking API (version 2022-10-19, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kendra-ranking-2022-10-19-openapi. Use when a task mentions Amazon Kendra Intelligent Ranking or operations such as CreateRescoreExecutionPlan, DeleteRescoreExecutionPlan, DescribeRescoreExecutionPlan.
---

# Amazon Kendra Intelligent Ranking

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kendra Intelligent Ranking API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kendra-ranking-2022-10-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kendra-ranking-2022-10-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kendra-ranking.{region}.api.aws`.
4. Authentication: API key (`hmac`).

## Operations (9)

- `CreateRescoreExecutionPlan` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.CreateRescoreExecutionPlan`: Creates a rescore execution plan.
- `DeleteRescoreExecutionPlan` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.DeleteRescoreExecutionPlan`: Deletes a rescore execution plan.
- `DescribeRescoreExecutionPlan` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.DescribeRescoreExecutionPlan`: Gets information about a rescore execution plan.
- `ListRescoreExecutionPlans` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.ListRescoreExecutionPlans`: Lists your rescore execution plans.
- `ListTagsForResource` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.ListTagsForResource`: Gets a list of tags associated with a specified resource.
- `Rescore` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.Rescore`: Rescores or re-ranks search results from a search service such as OpenSearch (self managed).
- `TagResource` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.TagResource`: Adds a specified tag to a specified rescore execution plan.
- `UntagResource` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.UntagResource`: Removes a tag from a rescore execution plan.
- `UpdateRescoreExecutionPlan` — `POST /#X-Amz-Target=AWSKendraRerankingFrontendService.UpdateRescoreExecutionPlan`: Updates a rescore execution plan.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kendra-ranking-2022-10-19-openapi/`.
