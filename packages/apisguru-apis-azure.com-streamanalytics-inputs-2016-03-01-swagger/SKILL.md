---
name: apisguru-apis-azure-com-streamanalytics-inputs-2016-03-01-af25f
description: Call the StreamAnalyticsManagementClient API (version 2016-03-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-streamanalytics-inputs-2016-03-01-swagger. Use when a task mentions StreamAnalyticsManagementClient or operations such as InputsListByStreamingJob, InputsGet, InputsCreateOrReplace.
---

# StreamAnalyticsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the StreamAnalyticsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-streamanalytics-inputs-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-streamanalytics-inputs-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `InputsListByStreamingJob` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs`: Lists all of the inputs under the specified streaming job.
- `InputsGet` — `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}`: Gets details about the specified input.
- `InputsCreateOrReplace` — `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}`: Creates an input or replaces an already existing input under an existing streaming job.
- `InputsDelete` — `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}`: Deletes an input from the streaming job.
- `InputsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}`: Updates an existing input under an existing streaming job.
- `InputsTest` — `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/inputs/{inputName}/test`: Tests whether an input’s datasource is reachable and usable by the Azure Stream Analytics service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-streamanalytics-inputs-2016-03-01-swagger/`.
