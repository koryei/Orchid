---
name: apisguru-apis-azure-com-datalake-analytics-job-2017-09-01-f3db4
description: Call the DataLakeAnalyticsJobManagementClient API (version 2017-09-01-preview, 13 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-analytics-job-2017-09-01-preview-swagger. Use when a task mentions DataLakeAnalyticsJobManagementClient or operations such as JobBuild, JobList, JobGet.
---

# DataLakeAnalyticsJobManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeAnalyticsJobManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-analytics-job-2017-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-analytics-job-2017-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (13)

- `JobBuild` — `POST /buildJob`: Builds (compiles) the specified job in the specified Data Lake Analytics account for job…
- `JobList` — `GET /jobs`: Lists the jobs, if any, associated with the specified Data Lake Analytics account.
- `JobGet` — `GET /jobs/{jobIdentity}`: Gets the job information for the specified job ID.
- `JobCreate` — `PUT /jobs/{jobIdentity}`: Submits a job to the specified Data Lake Analytics account.
- `JobUpdate` — `PATCH /jobs/{jobIdentity}`: Updates the job information for the specified job ID.
- `JobCancel` — `POST /jobs/{jobIdentity}/CancelJob`: Cancels the running job specified by the job ID.
- `JobGetDebugDataPath` — `GET /jobs/{jobIdentity}/GetDebugDataPath`: Gets the job debug data information specified by the job ID.
- `JobGetStatistics` — `GET /jobs/{jobIdentity}/GetStatistics`: Gets statistics of the specified job.
- `JobYield` — `POST /jobs/{jobIdentity}/YieldJob`: Pauses the specified job and places it back in the job queue, behind other jobs of equal or higher…
- `PipelineList` — `GET /pipelines`: Lists all pipelines.
- `PipelineGet` — `GET /pipelines/{pipelineIdentity}`: Gets the Pipeline information for the specified pipeline ID.
- `RecurrenceList` — `GET /recurrences`: Lists all recurrences.
- `RecurrenceGet` — `GET /recurrences/{recurrenceIdentity}`: Gets the recurrence information for the specified recurrence ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-analytics-job-2017-09-01-preview-swagger/`.
