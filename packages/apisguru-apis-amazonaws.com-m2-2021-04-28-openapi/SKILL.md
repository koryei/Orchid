---
name: apisguru-apis-amazonaws-com-m2-2021-04-28-openapi
description: Call the AWSMainframeModernization API (version 2021-04-28, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-m2-2021-04-28-openapi. Use when a task mentions AWSMainframeModernization or operations such as CancelBatchJobExecution, ListApplications, CreateApplication.
---

# AWSMainframeModernization

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWSMainframeModernization API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-m2-2021-04-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-m2-2021-04-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://m2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `CancelBatchJobExecution` — `POST /applications/{applicationId}/batch-job-executions/{executionId}/cancel`: Cancels the running of a specific batch job execution.
- `ListApplications` — `GET /applications`: Lists the applications associated with a specific Amazon Web Services account.
- `CreateApplication` — `POST /applications`: Creates a new application with given parameters.
- `CreateDataSetImportTask` — `POST /applications/{applicationId}/dataset-import-task`: Starts a data set import task for a specific application.
- `ListDeployments` — `GET /applications/{applicationId}/deployments`: Returns a list of all deployments of a specific application.
- `CreateDeployment` — `POST /applications/{applicationId}/deployments`: Creates and starts a deployment to deploy an application into a runtime environment.
- `ListEnvironments` — `GET /environments`: Lists the runtime environments.
- `CreateEnvironment` — `POST /environments`: Creates a runtime environment for a given runtime engine.
- `GetApplication` — `GET /applications/{applicationId}`: Describes the details of a specific application.
- `DeleteApplication` — `DELETE /applications/{applicationId}`: Deletes a specific application.
- `UpdateApplication` — `PATCH /applications/{applicationId}`: Updates an application and creates a new version.
- `DeleteApplicationFromEnvironment` — `DELETE /applications/{applicationId}/environment/{environmentId}`: Deletes a specific application from the specific runtime environment where it was previously…
- `GetEnvironment` — `GET /environments/{environmentId}`: Describes a specific runtime environment.
- `DeleteEnvironment` — `DELETE /environments/{environmentId}`: Deletes a specific runtime environment.
- `UpdateEnvironment` — `PATCH /environments/{environmentId}`: Updates the configuration details for a specific runtime environment.
- `GetApplicationVersion` — `GET /applications/{applicationId}/versions/{applicationVersion}`: Returns details about a specific version of a specific application.
- `GetBatchJobExecution` — `GET /applications/{applicationId}/batch-job-executions/{executionId}`: Gets the details of a specific batch job execution for a specific application.
- `GetDataSetDetails` — `GET /applications/{applicationId}/datasets/{dataSetName}`: Gets the details of a specific data set.
- `GetDataSetImportTask` — `GET /applications/{applicationId}/dataset-import-tasks/{taskId}`: Gets the status of a data set import task initiated with the CreateDataSetImportTask operation.
- `GetDeployment` — `GET /applications/{applicationId}/deployments/{deploymentId}`: Gets details of a specific deployment with a given deployment identifier.
- `GetSignedBluinsightsUrl` — `GET /signed-bi-url`: Gets a single sign-on URL that can be used to connect to AWS Blu Insights.
- `ListApplicationVersions` — `GET /applications/{applicationId}/versions`: Returns a list of the application versions for a specific application.
- `ListBatchJobDefinitions` — `GET /applications/{applicationId}/batch-job-definitions`: Lists all the available batch job definitions based on the batch job resources uploaded during the…
- `ListBatchJobExecutions` — `GET /applications/{applicationId}/batch-job-executions`: Lists historical, current, and scheduled batch job executions for a specific application.
- `ListDataSetImportHistory` — `GET /applications/{applicationId}/dataset-import-tasks`: Lists the data set imports for the specified application.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-m2-2021-04-28-openapi/`.
