---
name: apisguru-apis-azure-com-streamanalytics-functions-2016-03-e1bfe
description: Call the StreamAnalyticsManagementClient API (version 2016-03-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-streamanalytics-functions-2016-03-01-swagger. Use when a task mentions StreamAnalyticsManagementClient or operations such as FunctionsListByStreamingJob, FunctionsGet, FunctionsCreateOrReplace.
---

# StreamAnalyticsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StreamAnalyticsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-streamanalytics-functions-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-streamanalytics-functions-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `FunctionsListByStreamingJob` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions`: Lists all of the functions under the specified streaming job.
- `FunctionsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions/{functionName}`: Gets details about the specified function.
- `FunctionsCreateOrReplace` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions/{functionName}`: Creates a function or replaces an already existing function under an existing streaming job.
- `FunctionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions/{functionName}`: Deletes a function from the streaming job.
- `FunctionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions/{functionName}`: Updates an existing function under an existing streaming job.
- `FunctionsRetrieveDefaultDefinition` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions/{functionName}/RetrieveDefaultDefinition`: Retrieves the default definition of a function based on the parameters specified.
- `FunctionsTest` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/functions/{functionName}/test`: Tests if the information provided for a function is valid.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-streamanalytics-functions-2016-03-01-swagger/`.
