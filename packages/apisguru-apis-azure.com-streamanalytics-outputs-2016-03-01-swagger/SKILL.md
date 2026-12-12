---
name: apisguru-apis-azure-com-streamanalytics-outputs-2016-03-01-0e200
description: Call the StreamAnalyticsManagementClient API (version 2016-03-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-streamanalytics-outputs-2016-03-01-swagger. Use when a task mentions StreamAnalyticsManagementClient or operations such as OutputsListByStreamingJob, OutputsGet, OutputsCreateOrReplace.
---

# StreamAnalyticsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StreamAnalyticsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-streamanalytics-outputs-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-streamanalytics-outputs-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `OutputsListByStreamingJob` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs`: Lists all of the outputs under the specified streaming job.
- `OutputsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}`: Gets details about the specified output.
- `OutputsCreateOrReplace` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}`: Creates an output or replaces an already existing output under an existing streaming job.
- `OutputsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}`: Deletes an output from the streaming job.
- `OutputsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}`: Updates an existing output under an existing streaming job.
- `OutputsTest` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/outputs/{outputName}/test`: Tests whether an output’s datasource is reachable and usable by the Azure Stream Analytics service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-streamanalytics-outputs-2016-03-01-swagger/`.
