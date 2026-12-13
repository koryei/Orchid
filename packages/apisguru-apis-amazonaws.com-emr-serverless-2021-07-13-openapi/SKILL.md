---
name: apisguru-apis-amazonaws-com-emr-serverless-2021-07-13-openapi
description: Call the EMR Serverless API (version 2021-07-13, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-emr-serverless-2021-07-13-openapi. Use when a task mentions EMR Serverless or operations such as GetJobRun, CancelJobRun, ListApplications.
---

# EMR Serverless

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EMR Serverless API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-emr-serverless-2021-07-13-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-emr-serverless-2021-07-13-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://emr-serverless.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (15)

- `GetJobRun` — `GET /applications/{applicationId}/jobruns/{jobRunId}`: Displays detailed information about a job run.
- `CancelJobRun` — `DELETE /applications/{applicationId}/jobruns/{jobRunId}`: Cancels a job run.
- `ListApplications` — `GET /applications`: Lists applications based on a set of parameters.
- `CreateApplication` — `POST /applications`: Creates an application.
- `GetApplication` — `GET /applications/{applicationId}`: Displays detailed information about a specified application.
- `DeleteApplication` — `DELETE /applications/{applicationId}`: Deletes an application.
- `UpdateApplication` — `PATCH /applications/{applicationId}`: Updates a specified application.
- `GetDashboardForJobRun` — `GET /applications/{applicationId}/jobruns/{jobRunId}/dashboard`: Creates and returns a URL that you can use to access the application UIs for a job run.
- `ListJobRuns` — `GET /applications/{applicationId}/jobruns`: Lists job runs based on a set of parameters.
- `StartJobRun` — `POST /applications/{applicationId}/jobruns`: Starts a job run.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags assigned to the resources.
- `TagResource` — `POST /tags/{resourceArn}`: Assigns tags to resources.
- `StartApplication` — `POST /applications/{applicationId}/start`: Starts a specified application and initializes initial capacity if configured.
- `StopApplication` — `POST /applications/{applicationId}/stop`: Stops a specified application and releases initial capacity if configured.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes tags from resources.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-emr-serverless-2021-07-13-openapi/`.
