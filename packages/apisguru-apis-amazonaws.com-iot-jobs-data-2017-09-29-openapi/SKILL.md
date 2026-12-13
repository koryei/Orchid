---
name: apisguru-apis-amazonaws-com-iot-jobs-data-2017-09-29-openapi
description: Call the AWS IoT Jobs Data Plane API (version 2017-09-29, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iot-jobs-data-2017-09-29-openapi. Use when a task mentions AWS IoT Jobs Data Plane or operations such as DescribeJobExecution, UpdateJobExecution, GetPendingJobExecutions.
---

# AWS IoT Jobs Data Plane

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Jobs Data Plane API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iot-jobs-data-2017-09-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iot-jobs-data-2017-09-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://data.jobs.iot.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `DescribeJobExecution` — `GET /things/{thingName}/jobs/{jobId}`: Gets details of a job execution.
- `UpdateJobExecution` — `POST /things/{thingName}/jobs/{jobId}`: Updates the status of a job execution.
- `GetPendingJobExecutions` — `GET /things/{thingName}/jobs`: Gets the list of all jobs for a thing that are not in a terminal status.
- `StartNextPendingJobExecution` — `PUT /things/{thingName}/jobs/$next`: Gets and starts the next pending (status INPROGRESS or QUEUED) job execution for a thing.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iot-jobs-data-2017-09-29-openapi/`.
