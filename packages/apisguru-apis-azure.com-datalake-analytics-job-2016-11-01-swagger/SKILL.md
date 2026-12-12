---
name: apisguru-apis-azure-com-datalake-analytics-job-2016-11-01-764a2
description: Call the DataLakeAnalyticsJobManagementClient API (version 2016-11-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datalake-analytics-job-2016-11-01-swagger. Use when a task mentions DataLakeAnalyticsJobManagementClient or operations such as JobBuild, JobList, JobGet.
---

# DataLakeAnalyticsJobManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataLakeAnalyticsJobManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datalake-analytics-job-2016-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datalake-analytics-job-2016-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (11)

- `JobBuild` — `POST /BuildJob`: Builds (compiles) the specified job in the specified Data Lake Analytics account for job…
- `JobList` — `GET /Jobs`: Lists the jobs, if any, associated with the specified Data Lake Analytics account.
- `JobGet` — `GET /Jobs/{jobIdentity}`: Gets the job information for the specified job ID.
- `JobCreate` — `PUT /Jobs/{jobIdentity}`: Submits a job to the specified Data Lake Analytics account.
- `JobCancel` — `POST /Jobs/{jobIdentity}/CancelJob`: Cancels the running job specified by the job ID.
- `JobGetDebugDataPath` — `GET /Jobs/{jobIdentity}/GetDebugDataPath`: Gets the job debug data information specified by the job ID.
- `JobGetStatistics` — `GET /Jobs/{jobIdentity}/GetStatistics`: Gets statistics of the specified job.
- `PipelineList` — `GET /pipelines`: Lists all pipelines.
- `PipelineGet` — `GET /pipelines/{pipelineIdentity}`: Gets the Pipeline information for the specified pipeline ID.
- `RecurrenceList` — `GET /recurrences`: Lists all recurrences.
- `RecurrenceGet` — `GET /recurrences/{recurrenceIdentity}`: Gets the recurrence information for the specified recurrence ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datalake-analytics-job-2016-11-01-swagger/`.
