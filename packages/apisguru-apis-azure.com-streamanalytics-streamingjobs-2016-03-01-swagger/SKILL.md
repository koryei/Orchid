---
name: apisguru-apis-azure-com-streamanalytics-streamingjobs-2016-7fca5
description: Call the StreamAnalyticsManagementClient API (version 2016-03-01, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-streamanalytics-streamingjobs-2016-03-01-swagger. Use when a task mentions StreamAnalyticsManagementClient or operations such as OperationsList, StreamingJobsList, StreamingJobsListByResourceGroup.
---

# StreamAnalyticsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StreamAnalyticsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-streamanalytics-streamingjobs-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-streamanalytics-streamingjobs-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (9)

- `OperationsList` — `GET /providers/Microsoft.StreamAnalytics/operations`: Lists all of the available Stream Analytics related operations.
- `StreamingJobsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.StreamAnalytics/streamingjobs`: Lists all of the streaming jobs in the given subscription.
- `StreamingJobsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs`: Lists all of the streaming jobs in the specified resource group.
- `StreamingJobsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}`: Gets details about the specified streaming job.
- `StreamingJobsCreateOrReplace` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}`: Creates a streaming job or replaces an already existing streaming job.
- `StreamingJobsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}`: Deletes a streaming job.
- `StreamingJobsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}`: Updates an existing streaming job.
- `StreamingJobsStart` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/start`: Starts a streaming job.
- `StreamingJobsStop` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/stop`: Stops a running streaming job.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-streamanalytics-streamingjobs-2016-03-01-swagger/`.
