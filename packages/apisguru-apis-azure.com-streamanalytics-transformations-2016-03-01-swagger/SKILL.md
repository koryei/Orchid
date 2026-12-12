---
name: apisguru-apis-azure-com-streamanalytics-transformations-20-67d74
description: Call the StreamAnalyticsManagementClient API (version 2016-03-01, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-streamanalytics-transformations-2016-03-01-swagger. Use when a task mentions StreamAnalyticsManagementClient or operations such as TransformationsGet, TransformationsCreateOrReplace, TransformationsUpdate.
---

# StreamAnalyticsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StreamAnalyticsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-streamanalytics-transformations-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-streamanalytics-transformations-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `TransformationsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/transformations/{transformationName}`: Gets details about the specified transformation.
- `TransformationsCreateOrReplace` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/transformations/{transformationName}`: Creates a transformation or replaces an already existing transformation under an existing…
- `TransformationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/transformations/{transformationName}`: Updates an existing transformation under an existing streaming job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-streamanalytics-transformations-2016-03-01-swagger/`.
